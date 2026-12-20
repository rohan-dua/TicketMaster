import { MongoClient, type Db } from "mongodb";
import { getEnv } from "./config";

let clientPromise: Promise<MongoClient> | undefined;

export async function getDb(): Promise<Db> {
  const uri = getEnv("MONGODB_URI");

  if (!uri) {
    throw new Error("MONGODB_URI is not configured");
  }

  clientPromise ??= new MongoClient(uri).connect();
  const client = await clientPromise;
  return client.db("ticketmaster");
}
