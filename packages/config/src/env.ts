export function getPublicAppUrl():string {
 const value=process.env.NEXT_PUBLIC_APP_URL;
 if(!value) throw new Error("NEXT_PUBLIC_APP_URL is required");
 return value;
}
export function getServerEnv(name:string):string {
 const value=process.env[name];
 if(!value) throw new Error(name+" is required on the server");
 return value;
}
// Never import server-only secrets into client components or expose them through NEXT_PUBLIC_*.
