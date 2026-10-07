import api, { formatApiError } from "@/lib/api";

let loader;

function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  if (loader) return loader;
  loader = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = resolve;
    script.onerror = () => reject(new Error("Razorpay Checkout could not be loaded"));
    document.head.appendChild(script);
  });
  return loader;
}

export async function startRazorpayCheckout(endpoint, accountName) {
  const { data: order } = await api.post(endpoint);
  if (!order.configured) throw new Error(order.message);
  await loadCheckout();
  return new Promise((resolve, reject) => {
    const checkout = new window.Razorpay({
      key: order.key_id,
      order_id: order.provider_order_id,
      amount: order.amount_subunits,
      currency: order.currency,
      name: "APNASTAY",
      description: `${order.purpose.replaceAll("_", " ")} · ${order.invoice_number}`,
      prefill: { name: accountName || "" },
      theme: { color: "#12365a" },
      handler: async (response) => {
        try {
          const verified = await api.post("/payments/razorpay/verify", {
            gateway_order_id: order.gateway_order_id,
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
          });
          resolve(verified.data);
        } catch (error) {
          reject(new Error(formatApiError(error.response?.data?.detail)));
        }
      },
      modal: { ondismiss: () => resolve({ status: "CANCELLED", message: "Checkout was closed. No payment was confirmed." }) },
    });
    checkout.on("payment.failed", () => resolve({ status: "FAILED", message: "Payment failed. No receipt has been issued." }));
    checkout.open();
  });
}
