const axios = require('axios');
require('dotenv').config();

async function callGroqWithRetry(userPrompt, retries = 3, delay = 1000) {
  for (let i = 0; i < retries; i++) {
    try {
      console.log(`🔄 Groq AI Attempt ${i + 1}`);

      const systemPrompt = `
You are a senior financial AI assistant. Analyze this budget data and return ONLY valid JSON without any markdown formatting or extra text:

${userPrompt}

IMPORTANT: Return only the JSON object, no markdown blocks, no explanations, no extra text.
      `;

      const response = await axios.post('https://api.groq.com/openai/v1/chat/completions', {
        messages: [
          {
            role: "system",
            content: "You are a financial AI assistant. Always respond with valid JSON only, no additional text or formatting."
          },
          {
            role: "user",
            content: systemPrompt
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

      console.log('Raw Groq Response:', rawText);

      // Clean and extract JSON more reliably
      let cleanJson = rawText
        .replace(/```json/gi, '')
        .replace(/```/gi, '')
        .trim();

      // Find the JSON object boundaries
      const startBrace = cleanJson.indexOf('{');
      if (startBrace === -1) throw new Error("No opening brace found");

      let braceCount = 0;
      let endBrace = -1;
      
      for (let i = startBrace; i < cleanJson.length; i++) {
        if (cleanJson[i] === '{') braceCount++;
        if (cleanJson[i] === '}') braceCount--;
        if (braceCount === 0) {
          endBrace = i;
          break;
        }
      }

      if (endBrace === -1) throw new Error("No closing brace found");
      
      cleanJson = cleanJson.substring(startBrace, endBrace + 1);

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
