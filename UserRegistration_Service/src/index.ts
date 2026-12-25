type Rules = {
    isValid: (password: string) => boolean;
    errorMessage: string;
}

const rules: Rules[] = [
    {
        isValid: (p) => p.length >= 8,
        errorMessage: 'Password must be at least 8 characters long',
    },
    {
        isValid: (p) => /\d/.test(p),
        errorMessage: 'Password must contain at least one number',
    },
    {
        isValid: (p) => /[A-Z]/.test(p),
        errorMessage: 'Password should contain at least one uppercase letter',
    }
]
export const validatePassword = (password: string) => {
    const errors = rules.filter((rule) => !rule.isValid(password)).map((rule) => rule.errorMessage);
    return {
        isValid: errors.length === 0,
        errors
    }
}

type UserRepository = {
    save: (user: { email: string; password: string }) => void;
    findByEmail?: (email: string) => { id: string; email: string } | null
};

export const registerUser = (email: string, password: string, repository: UserRepository) => {
    const validation = validatePassword(password);

    if (repository.findByEmail?.(email)) {
        return {
            success: false,
            errors: ['Email is already registered'],
        };
    }

    if (!validation.isValid) {
        return {
            success: false,
            errors: validation.errors,
        };
    }



    repository.save({ email, password })
    return { success: true, errors: [] }
}