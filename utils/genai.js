const axios = require('axios');
require('dotenv').config();

async function callGroqWithRetry(prompt, retries = 3, delay = 1000) {
  for (let i = 0; i < retries; i++) {
    try {
      console.log(`🔄 Groq AI Attempt ${i + 1}`);

      const response = await axios.post('https://api.groq.com/openai/v1/chat/completions', {
        messages: [
          {
            role: "system",
            content: "You are a financial AI assistant. Always respond with valid JSON only, no additional text or formatting."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        model: "llama-3.3-70b-versatile",
        stream: false,
        temperature: 0.1
      }, {
        headers: {
          'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
          'Content-Type': 'application/json'
        }
      });

      const rawText = response.data.choices?.[0]?.message?.content || '';

      if (!rawText) throw new Error("Empty response from Groq");

      // 🧹 Clean the response: extract only the JSON content
      const jsonMatch = rawText.match(/\{[\s\S]*?\}/); // Matches the first {...} block
      if (!jsonMatch) throw new Error("No valid JSON found in Groq output");

      const cleanJson = jsonMatch[0];

      console.log('✅ Groq AI Success\n---\n' + cleanJson + '\n---');
      return cleanJson;
    } catch (err) {
      console.error(`❌ Error on attempt ${i + 1}: ${err.message}`);
      if (i < retries - 1) {
        console.log(`⏳ Waiting ${delay}ms before retry...`);
        await new Promise(res => setTimeout(res, delay));
        delay *= 2; // Exponential backoff
      } else {
        throw new Error(`Groq call failed after ${retries} attempts: ${err.message}`);
      }
    }
  }
}

module.exports = callGroqWithRetry;