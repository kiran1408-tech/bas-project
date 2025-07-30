const { GoogleGenerativeAI } = require('@google/generative-ai');
require('dotenv').config();

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

async function callGeminiWithRetry(prompt, retries = 3, delay = 1000) {
  for (let i = 0; i < retries; i++) {
    try {
      console.log(`🔄 Gemini Flash Attempt ${i + 1}`);
      
      const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
      const result = await model.generateContent(prompt);
      const text = result.response.text();
      
      console.log('✅ Gemini Flash Success');
      return text;
    } catch (err) {
      console.error(`❌ Error on attempt ${i + 1}:`, err.message);
      if (i < retries - 1) {
        console.log(`⏳ Waiting ${delay}ms before retry...`);
        await new Promise(res => setTimeout(res, delay));
        delay *= 2; // Exponential backoff
      } else {
        throw new Error(err.message);
      }
    }
  }
}

module.exports = callGeminiWithRetry;
