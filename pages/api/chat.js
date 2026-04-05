// pages/api/chat.js
// Цей файл виконується на СЕРВЕРІ — API ключ ніколи не потрапляє до браузера

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Тільки POST запити" });
  }

  const { messages, systemPrompt } = req.body;

  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: "Невірний формат запиту" });
  }

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY, // ключ лише на сервері
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 1000,
        system: systemPrompt,
        messages,
      }),
    });

    if (!response.ok) {
      const err = await response.json();
      console.error("Anthropic API error:", err);
      return res.status(500).json({ error: "Помилка AI сервісу" });
    }

    const data = await response.json();
    const text = data.content?.find((b) => b.type === "text")?.text || "";
    return res.status(200).json({ text });
  } catch (error) {
    console.error("Server error:", error);
    return res.status(500).json({ error: "Внутрішня помилка сервера" });
  }
}
