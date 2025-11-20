export {}

export type Role = "admin" | "user";

declare global {
    interface CustomJwtSessionClaims { 
        metadata: {
            role?: Roles;
        }
    }
}