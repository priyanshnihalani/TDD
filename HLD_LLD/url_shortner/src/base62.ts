export const encodedBase62 = (num: number) => {
    const ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
    if (num < 0) {
        Error("Number must be non-negative")
    }

    if (num == 0) {
        return "0"
    }

    let result = ""
    while (num > 0) {
        let rem = num % 62
        result = (ALPHABET[rem] ?? "") + result;
        num = Math.floor(num / 62);
    }

    return result
}