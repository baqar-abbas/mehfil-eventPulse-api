export const payAtVenueStrategy = {
  method: 'pay_at_venue',
  buildInitialPayment(event) {
    return {
      paymentMethod: 'pay_at_venue',
      paymentStatus: 'pending',
      amountDue: Number(event.price) || 0,
      amountPaid: 0,
      currency: event.currency || 'PKR',
    };
  },
};