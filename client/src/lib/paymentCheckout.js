let loading;
export async function openRazorpayCheckout(order, planTier, verify, onDismiss) {
  if (!window.Razorpay) {
    loading ||= new Promise((resolve,reject)=>{
      const script=document.createElement("script");
      script.src="https://checkout.razorpay.com/v1/checkout.js";
      script.onload=resolve;script.onerror=()=>{script.remove();loading=null;reject(new Error("Payment checkout unavailable"));};
      document.head.appendChild(script);
    });
    await loading;
  }
  if (!window.Razorpay || order.mode!=="live") throw new Error("Payment checkout unavailable");
  const checkout=new window.Razorpay({key:order.keyId,amount:Math.round(order.amount*100),currency:order.currency,order_id:order.orderId,name:"HireSmart AI",
    handler: response => verify({orderId:response.razorpay_order_id,paymentId:response.razorpay_payment_id,signature:response.razorpay_signature,planTier}),
    modal:{ondismiss:onDismiss}
  });
  checkout.on("payment.failed",onDismiss);
  checkout.open();
}
