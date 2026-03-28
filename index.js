require("dotenv").config();
const express = require("express");
const Anthropic = require("@anthropic-ai/sdk").default;
const path = require("path");

const app = express();
const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

app.post("/generate", async (req, res) => {
  const { name, birthYear, birthPlace, childhood, education, career, relationships, achievements, passions, values, legacy } = req.body;

  if (!name) {
    return res.status(400).json({ error: "Name is required." });
  }

  const userContent = `
Please generate a beautifully written, heartfelt life document for the following person.
Structure it as a flowing personal narrative — not a list. Use vivid, warm prose.

Name: ${name}
${birthYear ? `Birth Year: ${birthYear}` : ""}
${birthPlace ? `Birthplace: ${birthPlace}` : ""}
${childhood ? `Childhood & Early Life: ${childhood}` : ""}
${education ? `Education: ${education}` : ""}
${career ? `Career & Work: ${career}` : ""}
${relationships ? `Relationships & Family: ${relationships}` : ""}
${achievements ? `Achievements & Milestones: ${achievements}` : ""}
${passions ? `Passions & Hobbies: ${passions}` : ""}
${values ? `Core Values & Beliefs: ${values}` : ""}
${legacy ? `Legacy & What They Want to Be Remembered For: ${legacy}` : ""}

Generate a rich, flowing life story document with the following sections:
1. **The Beginning** — birth, origin, early years
2. **Formative Years** — education, key experiences that shaped them
3. **Finding Their Path** — career, purpose, major life decisions
4. **Love & Connection** — relationships, family, community
5. **A Life Well Lived** — achievements, passions, contributions
6. **The Heart of Who They Are** — values, philosophy, character
7. **Their Legacy** — what they leave behind, how they want to be remembered

Write with warmth, depth, and genuine humanity. Make it feel like a treasured document.
`.trim();

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  try {
    const stream = client.messages.stream({
      model: "claude-opus-4-6",
      max_tokens: 64000,
      thinking: { type: "adaptive" },
      system: `You are a gifted biographer and life story writer. You craft deeply personal,
beautifully written life documents that capture the essence of a person's journey.
Your writing is warm, literary, and treats every life as worthy of celebration.
Format your output in clean Markdown with clear section headers.`,
      messages: [{ role: "user", content: userContent }],
    });

    for await (const event of stream) {
      if (
        event.type === "content_block_delta" &&
        event.delta.type === "text_delta"
      ) {
        res.write(`data: ${JSON.stringify({ text: event.delta.text })}\n\n`);
      }
    }

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) {
      res.write(`data: ${JSON.stringify({ error: "Invalid API key. Check your .env file." })}\n\n`);
    } else if (err instanceof Anthropic.RateLimitError) {
      res.write(`data: ${JSON.stringify({ error: "Rate limited. Please try again shortly." })}\n\n`);
    } else {
      res.write(`data: ${JSON.stringify({ error: err.message || "Generation failed." })}\n\n`);
    }
    res.end();
  }
});

// Local dev: start the server. Vercel imports this file as a module instead.
if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`Life Doc Generator running at http://localhost:${PORT}`);
  });
}

module.exports = app;
