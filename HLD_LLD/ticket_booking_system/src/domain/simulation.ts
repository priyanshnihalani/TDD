export interface IPaymentProvider {
    charge(amount: number): Promise<{ success: boolean }>;
}

export class PaymentSimulator implements IPaymentProvider {
    constructor(private readonly mode: "SUCCEES" | "FAIL") { }

    async charge(amount: number) {
        return { success: this.mode === "SUCCEES" };
    }
}