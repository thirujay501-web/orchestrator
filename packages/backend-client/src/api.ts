export async function orchestratorFetch<T>(path:string,init:RequestInit={}):Promise<T>{
 const base=typeof window!=="undefined"?window.location.origin:(process.env.NEXT_PUBLIC_APP_URL||process.env.BETTER_AUTH_URL||process.env.NEXT_PUBLIC_API_URL);
 if(!base) throw new Error("Set NEXT_PUBLIC_APP_URL or BETTER_AUTH_URL for server-side API requests.");
 const response=await fetch(new URL(path,base),{...init,credentials:"include",headers:{"Content-Type":"application/json",...init.headers}});
 if(!response.ok) throw new Error("Backend request failed: "+response.status);
 return response.json() as Promise<T>;
}
