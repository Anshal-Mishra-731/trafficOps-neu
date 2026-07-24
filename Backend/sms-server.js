
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const twilio = require('twilio');

const app = express();
const PORT = 3001;

// Middleware
app.use(cors());
app.use(express.json());


// Twilio Configuration from .env
const TWILIO_CONFIG = {
  accountSid: process.env.TWILIO_ACCOUNT_SID,
  authToken: process.env.TWILIO_AUTH_TOKEN,
  fromNumber: process.env.TWILIO_PHONE_NUMBER // Set in .env
};

// Initialize Twilio client
const client = twilio(TWILIO_CONFIG.accountSid, TWILIO_CONFIG.authToken);

// SMS endpoint
app.post('/send-sms', async (req, res) => {
  try {
    const { to, message } = req.body;
    
    console.log('🚨 SENDING REAL SMS VIA TWILIO 🚨');
    console.log(`From: ${TWILIO_CONFIG.fromNumber}`);
    console.log(`To: ${to}`);
    console.log(`Message: ${message}`);
    
    const messageResponse = await client.messages.create({
      body: message,
      from: TWILIO_CONFIG.fromNumber,
      to: to
    });
    
    console.log('✅ SMS sent successfully! SID:', messageResponse.sid);
    
    res.json({
      success: true,
      message: 'SMS sent successfully',
      messageId: messageResponse.sid,
      status: messageResponse.status,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('❌ Error sending SMS:', error);
    
    let errorMessage = 'Failed to send SMS';
    let statusCode = 500;
    
    // Handle specific Twilio errors
    if (error.code === 21659) {
      errorMessage = 'Invalid Twilio phone number. Please check your Twilio console for the correct number.';
      statusCode = 400;
    } else if (error.code === 21614) {
      errorMessage = 'To number not verified. For trial accounts, verify the destination number in Twilio console.';
      statusCode = 400;
    } else if (error.code === 20003) {
      errorMessage = 'Authentication failed. Please check your Twilio credentials.';
      statusCode = 401;
    }
    
    res.status(statusCode).json({
      success: false,
      message: errorMessage,
      error: error.message,
      code: error.code,
      moreInfo: error.moreInfo,
      timestamp: new Date().toISOString()
    });
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'SMS Server is running', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`🚀 SMS Server running on http://localhost:${PORT}`);
  console.log(`📱 Twilio SMS service ready`);
});
