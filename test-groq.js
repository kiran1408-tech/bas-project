const callGroqWithRetry = require('./utils/genai');

async function testGroq() {
  try {
    console.log('Testing Groq API...');
    
    const prompt = `Return this JSON: {"test": "success", "message": "Groq is working"}`;
    const result = await callGroqWithRetry(prompt);
    
    console.log('✅ Groq Response:', result);
    console.log('✅ Parsed:', JSON.parse(result));
  } catch (error) {
    console.error('❌ Groq test failed:', error.message);
  }
}

testGroq();