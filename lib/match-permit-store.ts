type MatchPermitRecord = {
  id:string;
  expires:number|null;
  encryptionKey:CryptoKey;
  iv:Uint8Array<ArrayBuffer>;
  ciphertext:ArrayBuffer;
};

function openStore(): Promise<IDBDatabase> {
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open("mogul-match-approvals",1);
    request.onupgradeneeded=()=>{
      request.result.createObjectStore("approvals",{keyPath:"id"}).createIndex("expires","expires");
    };
    request.onerror=()=>reject(request.error);
    request.onblocked=()=>reject(new Error("The browser approval store is unavailable."));
    request.onsuccess=()=>resolve(request.result);
  });
}

async function transact<T>(operation:(store:IDBObjectStore)=>IDBRequest<T>) {
  const db=await openStore();
  try {
    return await new Promise<T>((resolve,reject)=>{
      const tx=db.transaction("approvals","readwrite");
      tx.onabort=()=>reject(tx.error);
      const store=tx.objectStore("approvals");
      const expired=store.index("expires").openCursor(IDBKeyRange.bound(1,Math.floor(Date.now()/1000)));
      expired.onsuccess=()=>{
        const cursor=expired.result;
        if (!cursor) return;
        cursor.delete();
        cursor.continue();
      };
      const request=operation(store);
      tx.oncomplete=()=>resolve(request.result);
    });
  } finally {
    db.close();
  }
}

const encode=(value:string)=>new TextEncoder().encode(value);

export async function readStoredMatchPermit(id:string):Promise<string|null> {
  const record:MatchPermitRecord|undefined=await transact(store=>store.get(id));
  if (!record || (record.expires!==null && record.expires<=Math.floor(Date.now()/1000))) return null;
  const value=await crypto.subtle.decrypt({name:"AES-GCM",iv:record.iv,additionalData:encode(id)},record.encryptionKey,record.ciphertext);
  return new TextDecoder().decode(value);
}

export async function storeMatchPermit(id:string,expires:number,value:string) {
  const encryptionKey=await crypto.subtle.generateKey({name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const ciphertext=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:encode(id)},encryptionKey,encode(value));
  const record:MatchPermitRecord={id,expires:expires||null,encryptionKey,iv,ciphertext};
  await transact(store=>store.put(record));
}

export async function deleteStoredMatchPermit(id:string) {
  await transact(store=>store.delete(id));
}
