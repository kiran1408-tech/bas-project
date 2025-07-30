const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_SENDER,       // Your Gmail address
    pass: process.env.EMAIL_PASSWORD      // App password, not regular password
  }
});

module.exports = async function sendMail(to, prediction) {
  const mailOptions = {
    from: process.env.EMAIL_SENDER,
    to: to,
    subject: `🚨 Budget Overspend Risk Detected for Project`,
    text: `
Hello Project Manager,

Our AI has predicted a high risk of budget overspend for your project.

📊 Prediction Details:
- Risk Level: ${prediction.RiskLevel}
- Confidence: ${prediction.Confidence}
- Predicted Overspend Date: ${prediction.PredictedOverspendDate}

🛠 Recommended Action:
${prediction.ActionPlan}

📄 Escalation Letter:
${prediction.EscalationLetter}

Please take the necessary action.

Best regards,
Budget Oversight AI System
    `
  };
  try {
    await transporter.sendMail(mailOptions);
    console.log('✅ Email sent successfully to', to);
  } catch (error) {
    console.error('❌ Failed to send email:', error);
  }
};
