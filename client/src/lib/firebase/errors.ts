export enum OperationType { CREATE="create", UPDATE="update", DELETE="delete", LIST="list", GET="get", WRITE="write" }
export function handleFirestoreError(error:unknown,operationType:OperationType,path:string|null):never {
 const raw=error instanceof Error?error.message:String(error);
 console.error("[Supabase]",{error:raw,operationType,path});
 throw new Error(raw);
}
export function friendlyErrorMessage(error:unknown,fallback="Something went wrong. Please try again."):string {
 if(!error)return fallback;
 const raw=error instanceof Error?error.message:String(error);
 if(raw.startsWith("unavailable:"))return raw;
 const s=raw.toLowerCase();
 if(s.includes("permission")||s.includes("row-level security"))return "You do not have permission to perform this action.";
 if(s.includes("invalid login credentials"))return "Invalid email or password.";
 if(s.includes("email not confirmed"))return "Please confirm your email address before signing in.";
 return raw||fallback;
}