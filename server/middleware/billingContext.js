const mongoose = require("mongoose");
const { Membership } = require("../models/Membership");
const Organization = require("../models/Organization");
const AppError = require("../utils/AppError");
const asyncHandler = require("./asyncHandler");
module.exports = asyncHandler(async (req, res, next) => {
  if (req.user.role === "candidate") return next();
  if (!["recruiter", "admin"].includes(req.user.role)) throw new AppError("Billing access denied", 403, "FORBIDDEN");
  const id = req.get("x-organization-id");
  if (!id || !mongoose.isObjectIdOrHexString(id)) throw new AppError("Select an organization", 400, "ORGANIZATION_REQUIRED");
  const membership = await Membership.findOne({organization: id, user: req.user._id, status: "active", role: {$in: ["owner", "admin"]}});
  if (!membership || !await Organization.exists({_id: id, status: "active"})) throw new AppError("Resource not found", 404, "RESOURCE_NOT_FOUND");
  req.auth.organizationId = String(membership.organization);
  next();
});
