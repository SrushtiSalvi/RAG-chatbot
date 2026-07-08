import { streamText, UIMessage, convertToModelMessages, tool, InferUITools, UIDataTypes, stepCountIs } from "ai";
import { openai } from "@ai-sdk/openai";
import { z } from "zod";
import { searchDocuments, getLatestDocumentFilename, getDocumentOverview } from "@/lib/search";

// Schema for TypeScript exports
const dummyTools = {
    searchKnowledgeBase: tool({
        description: "Search the knowledge base for relevant information",
        inputSchema: z.object({
            query: z.string().describe("The search query to find relevent documents"),
        }),
        execute: async () => ""
    }),
    getLatestDocumentOverview: tool({
        description: "Retrieve the first few chunks of the document",
        inputSchema: z.object({}),
        execute: async () => ""
    })
};

export type ChatTools = InferUITools<typeof dummyTools>;
export type ChatMessage = UIMessage<never, UIDataTypes, ChatTools>;

export async function POST(request: Request) {
    try {
        const { messages, filename } : { messages: ChatMessage[], filename?: string } = await request.json();
        const activeFilename = filename?.trim() ? filename : undefined;
        const activeDocumentContext = activeFilename
            ? `The active document for this conversation is "${activeFilename}". Treat it as the only relevant knowledge source for this conversation. Do not mix in information from other uploaded files.`
            : "No specific document is selected for this conversation.";

        const tools = {
            searchKnowledgeBase: tool({
                description: "Search the knowledge base for relevant information from the active document only",
                inputSchema: z.object({
                    query: z.string().describe("The search query to find relevent documents"),
                }),
                execute: async ({ query }) => {
                    try {
                        const results = await searchDocuments(query, 3, 0.25, activeFilename);
                        if (results.length === 0) {
                            return 'No relevant documents found';
                        }
                        const formattedResults = results.map((r, i) => `[${i+1}] ${r.content}`).join("\n\n");
                        return formattedResults;
                    } catch (error) {
                        console.error("Error searching knowledge base: ", error);
                        return {
                            success: false,
                            error: "Failed to search knowledge base",
                        };
                    }
                }
            }),
            getLatestDocumentOverview: tool({
                description: "Retrieve the first few chunks of the document to get an overview, summary, or introduction when the user asks to summarize it or asks what it is about.",
                inputSchema: z.object({}),
                execute: async () => {
                    try {
                        const docFilename = activeFilename || (await getLatestDocumentFilename());
                        if (!docFilename) {
                            return 'No documents have been uploaded yet.';
                        }
                        const chunks = await getDocumentOverview(docFilename, 30);
                        if (chunks.length === 0) {
                            return `No content found for document "${docFilename}".`;
                        }
                        const formattedResults = chunks.map((c, i) => `[Chunk ${i+1}] ${c.content}`).join("\n\n");
                        return `Document Name: "${docFilename}"\n\nContent:\n${formattedResults}`;
                    } catch (error) {
                        console.error("Error retrieving document overview: ", error);
                        return {
                            success: false,
                            error: "Failed to retrieve document overview",
                        };
                    }
                }
            })
        };

        const result = streamText({
            model: openai("gpt-4o-mini"),
            messages: convertToModelMessages(messages),
            tools,
            system: `You are a helpful assistant with access to a knowledge base containing uploaded documents/PDFs.
              Assume that a document has already been uploaded to the knowledge base.
              ${activeDocumentContext}
              When users ask general questions about "the document", "the PDF", "the file", "the upload", or ask you to summarize, explain, or tell them what it is about, you MUST use the getLatestDocumentOverview tool to retrieve the beginning of the document first.
              When users ask specific questions, search the knowledge base for relevant information using the searchKnowledgeBase tool.
              Base your answers on the retrieved search/overview results. Give concise answers that correctly answer what the user is asking for.`,
            stopWhen: stepCountIs(2),
        });

        return result.toUIMessageStreamResponse();
    } catch(error) {
        console.log("Error streaming chat completion: ", error);
        return new Response("Failed to stream chat completion", {status: 500});
    }
}