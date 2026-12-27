import { createSeed } from "./seed.js";
import { addClassics } from "./classics.js";

let opened;
let initialized;
const key = "release-1";
function openDatabase() {
  if (!opened) opened = new Promise((resolve,reject) => {
    const request = indexedDB.open("multilingual-books-demo",1);
    request.onupgradeneeded = () => request.result.createObjectStore("showcase");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch(error => { opened = null; throw error; });
  return opened;
}
async function read() {
  const db = await openDatabase();
  return new Promise((resolve,reject) => {
    const request = db.transaction("showcase").objectStore("showcase").get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function write(state) {
  const db = await openDatabase();
  return new Promise((resolve,reject) => {
    const tx = db.transaction("showcase","readwrite");
    tx.objectStore("showcase").put(state,key);
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error || new Error("The demo could not save this change."));
  });
}
let queue = Promise.resolve();
function exclusive(action) {
  if (navigator.locks) return navigator.locks.request("multilingual-books-demo-write", action);
  const task = queue.then(action);
  queue = task.catch(()=>{});
  return task;
}
export async function withState(changes, action) {
  if (!initialized) initialized = exclusive(async () => {
    const saved = await read();
    const state = saved || await createSeed();
    const added = await addClassics(state);
    if (!saved || added) await write(state);
  }).catch(error => { initialized = null; throw error; });
  await initialized;
  async function run() {
    const state = await read();
    const result = await action(state);
    if (changes) await write(state);
    return result;
  }
  return changes ? exclusive(run) : run();
}
