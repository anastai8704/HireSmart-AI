const crypto = require("node:crypto");
const path = require("node:path");
const User = require("../models/User");
const { Resume, ResumeVersion, ParsedResume } = require("../models/Resume");
const storageService = require("./storageService");
const resumeService = require("./resumeService");
const { analyzeResume, extractContactInfo, extractSkills } = require("./resumeAnalyzerService");
const { extractYearsOfExperience, normalizeSkill } = require("./textAnalysis");
const AppError = require("../utils/AppError");

// Inspect ZIP central-directory metadata before handing the archive to the parser.
const validateDocxArchive = (buffer) => {
  const bad = () => { throw new AppError("The uploaded archive is not a valid DOCX document or exceeds archive limits",415,"FILE_CONTENT_MISMATCH"); };
  let end=-1;
  for(let i=buffer.length-22;i>=Math.max(0,buffer.length-65557);i--){
    if(buffer.readUInt32LE(i)===0x06054b50 && i+22+buffer.readUInt16LE(i+20)===buffer.length){end=i;break;}
  }
  if(end<0)bad();
  const count=buffer.readUInt16LE(end+10), length=buffer.readUInt32LE(end+12), start=buffer.readUInt32LE(end+16);
  if(!count||count>1000||buffer.readUInt16LE(end+4)||buffer.readUInt16LE(end+6)||buffer.readUInt16LE(end+8)!==count||start+length!==end)bad();
  let p=start,total=0,document=false,types=false;
  const seen=new Set();
  for(let n=0;n<count;n++){
    if(p+46>end||buffer.readUInt32LE(p)!==0x02014b50)bad();
    const flags=buffer.readUInt16LE(p+8), compressed=buffer.readUInt32LE(p+20), size=buffer.readUInt32LE(p+24), nameLen=buffer.readUInt16LE(p+28), extra=buffer.readUInt16LE(p+30), comment=buffer.readUInt16LE(p+32), offset=buffer.readUInt32LE(p+42);
    const next=p+46+nameLen+extra+comment;
    if(!nameLen||next>end||flags&1||size>16*1024*1024||offset+30>start||buffer.readUInt32LE(offset)!==0x04034b50)bad();
    const name=buffer.toString("utf8",p+46,p+46+nameLen);
    if(seen.has(name)||name.includes("\\")||name.startsWith("/")||name.split("/").includes("..")||name.includes("\0")||/vbaProject\.bin$/i.test(name))bad();
    const localNameLen=buffer.readUInt16LE(offset+26),localExtra=buffer.readUInt16LE(offset+28);
    if(offset+30+localNameLen+localExtra+compressed>start||buffer.toString("utf8",offset+30,offset+30+localNameLen)!==name)bad();
    seen.add(name);total+=size;if(total>32*1024*1024)bad();
    if(name==="word/document.xml")document=true;
    if(name==="[Content_Types].xml")types=true;
    p=next;
  }
  if(p!==end||!document||!types)bad();
};
const verifyContent = (buffer, filename, declaredMime) => {
  if(!Buffer.isBuffer(buffer)||buffer.length>10*1024*1024||typeof filename!=="string"||filename.length>255)throw new AppError("Invalid resume file",415,"FILE_CONTENT_MISMATCH");
  const ext = path.extname(filename).toLowerCase();
  const pdf = buffer.length >= 5 && buffer.subarray(0, 5).toString() === "%PDF-";
  const zip =
    buffer.length >= 4 &&
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    [0x03, 0x05, 0x07].includes(buffer[2]) &&
    [0x04, 0x06, 0x08].includes(buffer[3]);
  if (pdf && ext === ".pdf" && declaredMime === "application/pdf") return "application/pdf";
  if (
    zip &&
    ext === ".docx" &&
    declaredMime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    validateDocxArchive(buffer);
    return declaredMime;
  }
  throw new AppError(
    "File content does not match the declared PDF or DOCX type",
    415,
    "FILE_CONTENT_MISMATCH",
  );
};

const createVersion = async ({ user, file }) => {
  const mimeType = verifyContent(file.buffer, file.originalname, file.mimetype);
  await require("./malwareScannerService").scan(file.buffer);
  const sha256 = crypto.createHash("sha256").update(file.buffer).digest("hex");
  const duplicate = await ResumeVersion.findOne({
    candidate: user._id,
    sha256,
    processingStatus: { $ne: "deleted" },
  });
  if (duplicate) return { version: duplicate, duplicate: true };
  let resume = await Resume.findOne({ candidate: user._id, isPrimary: true, status: "active" });
  if (!resume) resume = await Resume.create({ candidate: user._id });
  const latest = await ResumeVersion.findOne({ resume: resume._id })
    .sort({ version: -1 })
    .select("version");
  const stored = await storageService.saveFile({
    buffer: file.buffer,
    originalName: file.originalname,
  });
  try {
    const version = await ResumeVersion.create({
      resume: resume._id,
      candidate: user._id,
      version: (latest?.version || 0) + 1,
      originalName: path
        .basename(file.originalname)
        .replace(/[\r\n\0]/g, "")
        .slice(0, 255),
      mimeType,
      size: file.size,
      sha256,
      storageKey: stored.storageKey,
      storageProvider: stored.provider,
    });
    resume.currentVersion = version._id;
    await resume.save();
    return { version, duplicate: false };
  } catch (error) {
    await storageService.deleteFile(stored.storageKey, stored.provider);
    throw error;
  }
};

const processVersion = async (versionId) => {
  const version = await ResumeVersion.findById(versionId).select("+storageKey +text");
  if (!version || ["ready", "deleted"].includes(version.processingStatus)) return version;
  version.processingStatus = "processing";
  version.processingStage = "parsing";
  version.parseAttempts += 1;
  await version.save();
  try {
    const stream = await storageService.getFileStream(version.storageKey, version.storageProvider);
    const chunks = [];
    let bytes = 0;
    for await (const chunk of stream) { bytes += chunk.length; if(bytes > 10*1024*1024) throw new AppError("Resume exceeds size limit",413,"FILE_TOO_LARGE"); chunks.push(chunk); }
    const buffer = Buffer.concat(chunks);
    verifyContent(buffer, version.originalName, version.mimeType);
    const parsed = await resumeService.parseResumeContent(buffer, version.originalName);
    if(parsed.text.length>250000)throw new AppError("Resume extracted text exceeds processing limit",422,"RESUME_TEXT_TOO_LARGE");
    if (!parsed.text || parsed.text.length < 20)
      throw new AppError(
        "No readable text was found. The document may be scanned, corrupt, or password protected.",
        422,
        "RESUME_TEXT_UNREADABLE",
      );
    version.processingStage = "analyzing";
    version.text = parsed.text;
    version.summary = parsed.summary;
    const report = analyzeResume(parsed.text);
    const found = extractSkills(parsed.text);
    const Consent = require("../models/Consent");
    const allowExternal = Boolean(
      await Consent.exists({ user: version.candidate, purpose: "ai_processing", revokedAt: null }),
    );
    const extraction = await require("./ai/orchestrator").run({
      feature: "resume_extraction",
      input: { resumeText: parsed.text },
      user: version.candidate,
      subjectType: "resume_version",
      subjectId: version._id,
      allowExternal,
    });
    await ParsedResume.findOneAndUpdate(
      { resumeVersion: version._id },
      {
        candidate: version.candidate,
        contact: extraction.contact || extractContactInfo(parsed.text),
        skills: (
          extraction.skills ||
          found.all.map((name) => ({
            name,
            confidence: 0.75,
            evidence: `Detected in resume text: ${name}`,
          }))
        ).map((item) => ({ ...item, normalized: normalizeSkill(item.name) })),
        experienceYears: extraction.experienceYears ?? extractYearsOfExperience(parsed.text),
        education: extraction.education || [],
        experiences: extraction.experiences || [],
        analysis: report,
        confidence: extraction.confidence,
        warnings: extraction.warnings || [],
      },
      { upsert: true, returnDocument: "after", runValidators: true },
    );
    version.processingStatus = "ready";
    version.processingStage = "complete";
    version.analyzedAt = new Date();
    version.failureCode = "";
    version.failureMessage = "";
    await version.save();
    const resume = await Resume.findById(version.resume);
    if (resume?.isPrimary) {
      await User.updateOne(
        { _id: version.candidate },
        {
          resume: version.storageKey,
          resumeProvider: version.storageProvider,
          resumeOriginalName: version.originalName,
          resumeMimeType: version.mimeType,
          resumeSize: version.size,
          resumeUploadedAt: version.createdAt,
          resumeText: parsed.text,
          resumeSummary: parsed.summary,
          skills: found.all,
        },
      );
    }
    return version;
  } catch (error) {
    version.processingStatus = version.parseAttempts < 3 ? "failed" : "rejected";
    version.failureCode = error.code || "PARSE_FAILED";
    version.failureMessage = String(error.message).slice(0, 500);
    await version.save();
    throw error;
  }
};
module.exports = { verifyContent, createVersion, processVersion };
