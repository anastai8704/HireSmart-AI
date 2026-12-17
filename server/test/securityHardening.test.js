process.env.NODE_ENV = "test";
process.env.PAYMENT_MODE = "simulation";
const test=require("node:test");
const assert=require("node:assert/strict");
const request=require("supertest");
const app=require("../app");
const {startDatabase,clearDatabase,stopDatabase}=require("./setup");
const {PaymentTransaction}=require("../models/PaymentTransaction");
const {Subscription}=require("../models/Subscription");
const Job=require("../models/Job");
const Organization=require("../models/Organization");
const User=require("../models/User");
const {verifyContent}=require("../services/resumeProcessingService");
const {verifyPaymentSignature}=require("../services/paymentService");
const {OpenAICompatibleProvider}=require("../services/ai/provider");
const http=require("node:http");

const account=async(email,intent="candidate",organizationName)=>{
  const password="StrongPassword123!";
  const reg=await request(app).post("/api/v1/auth/register").send({email,password,displayName:"Security Test",accountIntent:intent,organizationName,termsConsent:true});
  assert.equal(reg.status,201,JSON.stringify(reg.body));
  const login=await request(app).post("/api/v1/auth/login").send({email,password});
  assert.equal(login.status,200,JSON.stringify(login.body));
  return {token:login.body.data.accessToken,orgId:reg.body.data.organization?.id};
};
const bearer=token=>({Authorization:"Bearer "+token});
test.before(async()=>{await startDatabase();await clearDatabase();await PaymentTransaction.init();await Subscription.init();});
test.after(async()=>{await stopDatabase();});
test("Revoked access token is rejected; candidate and organization billing is isolated",async()=>{
  const a=await account("security-a@example.invalid"), b=await account("security-b@example.invalid");
  const org=await account("security-org@example.invalid","recruiter","Security Test Org");
  const other=await account("security-other@example.invalid","recruiter","Security Other Org");
  const path="/api/v1/subscriptions";
  const checkout=await request(app).post(path+"/checkout").set(bearer(a.token)).send({planTier:"candidate_plus"});
  assert.equal(checkout.status,200,JSON.stringify(checkout.body));
  const payload={...checkout.body.data.simulationHelper,planTier:"candidate_plus"};
  const wrong=await request(app).post(path+"/verify-payment").set(bearer(b.token)).send(payload);
  assert.equal(wrong.status,404);
  const invalid=await request(app).post(path+"/verify-payment").set(bearer(a.token)).send({...payload,signature:"0".repeat(64)});
  assert.equal(invalid.status,400);
  assert.equal((await PaymentTransaction.findOne({gatewayOrderId:payload.orderId})).status,"initiated");
  const paid=await request(app).post(path+"/verify-payment").set(bearer(a.token)).send(payload);
  assert.equal(paid.status,200,JSON.stringify(paid.body));
  const period=paid.body.data.subscription.currentPeriodEnd;
  const replay=await request(app).post(path+"/verify-payment").set(bearer(a.token)).send(payload);
  assert.equal(replay.status,200);assert.equal(replay.body.data.subscription.currentPeriodEnd,period);
  assert.equal(await PaymentTransaction.countDocuments({gatewayOrderId:payload.orderId,status:"captured"}),1);
  assert.equal((await request(app).get(path+"/current").set(bearer(other.token)).set("X-Organization-Id",org.orgId)).status,404);
  assert.equal((await request(app).get(path+"/current").set(bearer(org.token)).set("X-Organization-Id",org.orgId)).status,200);
  assert.equal((await request(app).post("/api/v1/ai/candidate_summary").set(bearer(org.token)).send({input:{}})).status,403);
  const recruiter=await User.findOne({email:"security-org@example.invalid"});
  const draft=await Job.create({recruiter:recruiter._id,salary:500000,skills:["Node.js"],organization:org.orgId,title:"Private vacancy",company:"Private",location:"Pune",experience:"1 year",description:"Private unpublished vacancy details",requiredSkills:["Node.js"],status:"draft"});
  assert.equal((await request(app).post("/api/v1/ai/job_explanation").set(bearer(a.token)).send({input:{jobId:String(draft._id)}})).status,404);
  await Organization.updateOne({_id:org.orgId},{$set:{status:"suspended"}});
  assert.equal((await request(app).get(path+"/current").set(bearer(org.token)).set("X-Organization-Id",org.orgId)).status,404);
  assert.equal((await request(app).post("/api/v1/auth/logout").set(bearer(a.token))).status,204);
  assert.equal((await request(app).get(path+"/current").set(bearer(a.token))).status,401);
});
test("Simulation credentials never verify a live order, malformed DOCX is rejected",()=>{
 assert.equal(verifyPaymentSignature({gateway:"razorpay",orderId:"order_example",paymentId:"pay_example",signature:"sim_sig_order_example"}),false);
 assert.throws(()=>verifyContent(Buffer.concat([Buffer.from([80,75,3,4]),Buffer.from("word/document.xml")]),"resume.docx","application/vnd.openxmlformats-officedocument.wordprocessingml.document"),/archive/);
});
test("AI response limit rejects oversized streamed data",async()=>{
 const server=http.createServer((_req,res)=>{res.writeHead(200,{"content-type":"application/json"});res.end("x".repeat(2000001));});
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 try{const provider=new OpenAICompatibleProvider({baseUrl:"http://127.0.0.1:"+server.address().port,apiKey:"test",model:"test"});
 await assert.rejects(()=>provider.generateStructured({system:"safe",prompt:"{}",schemaName:"test",timeoutMs:5000}),/size limit/);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
