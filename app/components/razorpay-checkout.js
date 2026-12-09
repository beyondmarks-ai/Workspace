let loading;

export function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  if (!loading) loading = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = resolve;
    script.onerror = () => {
      script.remove();
      loading = null;
      reject(new Error('Checkout could not load. Please try again.'));
    };
    document.head.appendChild(script);
  });
  return loading;
}

export async function paymentRequest(body) {
  const response = await fetch('/api/auth/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) throw Object.assign(new Error(result?.error || 'Checkout is temporarily unavailable. Please try again.'), { details: result });
  return result;
}
