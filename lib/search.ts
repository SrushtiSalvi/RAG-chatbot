import { cosineDistance, gt, desc, sql, eq, and } from "drizzle-orm";
import { db } from "./db-config";
import { generateEmbedding } from "./embeddings";
import { documents } from "./db-schema";

export async function searchDocuments(query: string, limit : number = 5, threshold: number = 0.25, filename?: string) {
    const embedding = await generateEmbedding(query);
    const similarity = sql<number>`1- (${cosineDistance(documents.embedding, embedding)})`;
    
    const conditions = [gt(similarity, threshold)];
    if (filename) {
        conditions.push(eq(documents.filename, filename));
    }

    const similarDocuments = await db.select({
        id: documents.id,
        content: documents.content,
        similarity: similarity,
    }).from(documents)
    .where(and(...conditions))
    .orderBy(desc(similarity))
    .limit(limit);

    return similarDocuments;
}

export async function getUploadedFiles(): Promise<string[]> {
    const files = await db.selectDistinct({
        filename: documents.filename
    })
    .from(documents)
    .where(sql`${documents.filename} is not null`);
    
    return files.map(f => f.filename!).filter(Boolean);
}

export async function getLatestDocumentFilename(): Promise<string | null> {
    const latestDoc = await db.select({
        filename: documents.filename
    })
    .from(documents)
    .where(sql`${documents.filename} is not null`)
    .orderBy(desc(documents.id))
    .limit(1);

    return latestDoc.length > 0 ? latestDoc[0].filename : null;
}

export async function getDocumentOverview(filename: string, limit: number = 30): Promise<Array<{ id: number; content: string }>> {
    const chunks = await db.select({
        id: documents.id,
        content: documents.content
    })
    .from(documents)
    .where(sql`${documents.filename} = ${filename}`)
    .orderBy(documents.id)
    .limit(limit);

    return chunks;
}