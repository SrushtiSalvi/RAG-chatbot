// src/app/upload/actions.ts
"use server";

import pdf from "pdf-parse-fixed";
import { db } from "@/lib/db-config";
import { documents } from "@/lib/db-schema";
import { generateEmbeddings } from "@/lib/embeddings";
import { chunkContent } from "@/lib/chunking";

export async function processPdfFile(formData: FormData) {
  try {
    const file = formData.get("pdf") as File;

    // Convert File to Buffer and extract text
    const buffer = Buffer.from(await file.arrayBuffer());

    // 🧠 Extract text with pdf-parse-fixed
    const data = await pdf(buffer);
    const textContent = data.text;

    if (!textContent.trim()) {
      return { success: false, error: "No text could be extracted" };
    }

    // Chunk the text
    const chunks = await chunkContent(data.text);

    // Generate embeddings
    const embeddings = await generateEmbeddings(chunks);

    // Store in database
    const records = chunks.map((chunk, index) => ({
      content: chunk,
      embedding: embeddings[index],
      filename: file.name,
    }));

    await db.insert(documents).values(records);

    return {
      success: true,
      message: `Created ${records.length} searchable chunks`,
    };
  } catch (error) {
    console.error("PDF processing error:", error);
    return {
      success: false,
      error: "Failed to process PDF",
    };
  }
}

export async function getUploadedFilesAction() {
  try {
    const { getUploadedFiles } = await import("@/lib/search");
    return await getUploadedFiles();
  } catch (error) {
    console.error("Failed to get uploaded files:", error);
    return [];
  }
}