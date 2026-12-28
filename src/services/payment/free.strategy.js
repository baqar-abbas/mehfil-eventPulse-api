export const freePaymentStrategy = {
  method: 'free',
  buildInitialPayment(event) {
    return {
      paymentMethod: 'free',
      paymentStatus: 'not_required',
      amountDue: 0,
      amountPaid: 0,
      currency: event.currency || 'PKR',
    };
  },
};