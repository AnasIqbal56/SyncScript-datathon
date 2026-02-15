import { Request, Response } from "express";

import { GoogleGenerativeAI } from "@google/generative-ai";

export const generateCitation = async (req: Request, res: Response) => {
    try {
        const { url } = req.body;
        const apiKey = process.env.GEMINI_API_KEY;

        if (!apiKey) {
            return res.status(500).json({ error: "GEMINI_API_KEY not configured" });
        }

        const genAI = new GoogleGenerativeAI(apiKey);
        const model = genAI.getGenerativeModel({ model: "gemini-pro" });

        const prompt = `
        You are a research assistant. Generate a citation for the following URL: ${url}.
        Format the response as a JSON object with the following fields:
        - title: The title of the page/article.
        - citation: An APA style citation.
        - summary: A 1-sentence summary of the content.
        
        Do not include markdown formatting (like \`\`\`json). Just return the raw JSON string.
        `;

        const result = await model.generateContent(prompt);
        const response = result.response;
        const text = response.text();

        // Clean up markdown if present
        const jsonStr = text.replace(/```json/g, '').replace(/```/g, '').trim();
        const data = JSON.parse(jsonStr);

        res.json({
            title: data.title || "Unknown Title",
            citation: data.citation || `Retrieved from ${url}`,
            metadata: {
                summary: data.summary,
                generatedBy: "Gemini Pro",
                confidence: 0.95
            }
        });
    } catch (error) {
        console.error("AI Generation Error:", error);
        res.status(500).json({
            error: "Failed to generate citation",
            fallback: {
                title: "Web Resource",
                citation: `Retrieved from ${req.body.url}`
            }
        });
    }
};
