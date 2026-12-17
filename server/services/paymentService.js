const crypto = require("node:crypto");
const AppError = require("../utils/AppError");
const keyId = process.env.RAZORPAY_KEY_ID || "";
const secret = process.env.RAZORPAY_KEY_SECRET || "";
const production = process.env.NODE_ENV === "production";
const PAYMENT_MODE = process.env.PAYMENT_MODE || (production || (keyId && secret) ? "live" : "simulation");
const simulationSecret = crypto.randomBytes(32);
const simulationEnabled = () => !production && PAYMENT_MODE === "simulation";
const instance = () => {
  if (PAYMENT_MODE !== "live" || !keyId || !secret) throw new AppError("Payment gateway is unavailable", 503, "PAYMENT_UNAVAILABLE");
  const Razorpay = require("razorpay");
  return new Razorpay({key_id:keyId,key_secret:secret});
};
const createOrder = async ({amount,currency="INR",receipt="",notes={}}) => {
  if (!Number.isFinite(amount) || amount <= 0) throw new AppError("Invalid payment amount",400,"INVALID_PAYMENT");
  if (simulationEnabled()) return {orderId:"order_sim_"+crypto.randomBytes(16).toString("hex"),amount,currency,receipt,status:"created",mode:"simulation",keyId:"sim_key_hiresmart_test"};
  const order = await instance().orders.create({amount:Math.round(amount*100),currency,receipt,notes});
  if (order.amount !== Math.round(amount*100) || order.currency !== currency || typeof order.id !== "string") throw new AppError("Invalid gateway response",502,"PAYMENT_UNAVAILABLE");
  return {orderId:order.id,amount:order.amount/100,currency:order.currency,receipt:order.receipt,status:order.status,mode:"live",keyId};
};
const generateSimulationSignature = (orderId,paymentId) => {
  if (!simulationEnabled()) throw new AppError("Simulation is disabled",403,"FORBIDDEN");
  return crypto.createHmac("sha256",simulationSecret).update(orderId+"|"+paymentId).digest("hex");
};
const verifyPaymentSignature = ({orderId,paymentId,signature,gateway}) => {
  if (typeof orderId !== "string" || typeof paymentId !== "string" || typeof signature !== "string" || !/^[a-fA-F0-9]{64}$/.test(signature)) return false;
  if (gateway === "simulation" && !simulationEnabled()) return false;
  if (gateway !== "simulation" && (gateway !== "razorpay" || PAYMENT_MODE !== "live" || !secret || orderId.startsWith("order_sim_"))) return false;
  const expected = gateway === "simulation" ? generateSimulationSignature(orderId,paymentId) : crypto.createHmac("sha256",secret).update(orderId+"|"+paymentId).digest("hex");
  return crypto.timingSafeEqual(Buffer.from(expected,"hex"),Buffer.from(signature,"hex"));
};
const verifyCapturedPayment = async (txn,paymentId) => {
  if (txn.gateway === "simulation") return simulationEnabled();
  const payment = await instance().payments.fetch(paymentId);
  return payment.id === paymentId && payment.order_id === txn.gatewayOrderId && payment.amount === Math.round(txn.amount*100) && payment.currency === txn.currency && payment.status === "captured";
};
const generateInvoiceNumber = () => "INV-"+new Date().toISOString().slice(0,7).replace("-","")+"-"+crypto.randomBytes(5).toString("hex").toUpperCase();
module.exports={createOrder,verifyPaymentSignature,verifyCapturedPayment,generateSimulationSignature,generateInvoiceNumber,PAYMENT_MODE};
