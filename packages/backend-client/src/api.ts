export async function orchestratorFetch<T>(path:string,init:RequestInit={}):Promise<T>{
 const base=process.env.NEXT_PUBLIC_API_URL;
 if(!base) throw new Error("NEXT_PUBLIC_API_URL is not configured");
 const response=await fetch(new URL(path,base),{...init,credentials:"include",headers:{"Content-Type":"application/json",...init.headers}});
 if(!response.ok) throw new Error("Backend request failed: "+response.status);
 return response.json() as Promise<T>;
}
