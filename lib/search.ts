import { cosineDistance, gt, desc, sql } from "drizzle-orm";
import { db } from "./db-config";
import { generateEmbedding } from "./embeddings";
import { documents } from "./db-schema";

export async function searchDocuments(query: string, limit : number = 5, threshold: number = 0.5) {
    const embedding = await generateEmbedding(query);
    const similarity = sql<number>`1- (${cosineDistance(documents.embedding, embedding)})`;
    const similarDocuments = await db.select({
        id: documents.id,
        content: documents.content,
        similarity: similarity,
    }).from(documents)
    .where(gt(similarity, threshold))
    .orderBy(desc(similarity))
    .limit(limit);

    return similarDocuments;
}