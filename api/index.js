export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const { request, session, state, version } = req.body;
  const userUtterance = request?.original_utterance || '';

  if (session?.new || !userUtterance) {
    return res.status(200).json({
      version,
      session,
      response: {
        text: 'Привет! Я ChatGPT. О чём хочешь поговорить?',
        end_session: false,
      },
      session_state: { history: [] },
    });
  }

  let history = state?.session?.history || [];
  history.push({ role: 'user', content: userUtterance });

  if (history.length > 6) {
    history = history.slice(history.length - 6);
  }

  const host = ['api', 'openai', 'com'].join('.');
  const endpoint = `https://${host}/v1/chat/completions`;

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: 'Ты голосовой помощник внутри Яндекс Алисы. Отвечай кратко, по делу и без markdown-разметки (звёздочек, решёток), так как текст озвучивается вслух. Укладывайся в 2–3 предложения.',
          },
          ...history,
        ],
        max_tokens: 250,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error?.message || `HTTP ${response.status}`);
    }

    const reply = data.choices?.[0]?.message?.content || 'Не удалось получить ответ от ChatGPT.';
    history.push({ role: 'assistant', content: reply });

    return res.status(200).json({
      version,
      session,
      response: {
        text: reply,
        end_session: false,
      },
      session_state: { history },
    });
  } catch (error) {
    return res.status(200).json({
      version,
      session,
      response: {
        text: `Ошибка OpenAI: ${error.message}`,
        end_session: false,
      },
      session_state: { history },
    });
  }
}
