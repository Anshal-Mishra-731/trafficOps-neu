// Twilio SMS Service - Using Backend Server
const SMS_SERVER_URL = 'http://localhost:3001'; // Fixed to match actual server port
const POLICE_NUMBER = '+919451302544'; // Police/Emergency contact number

// Send real SMS via backend server
export const sendEmergencySMS = async (message) => {
  try {
    console.log('🚨 SENDING REAL SMS VIA BACKEND 🚨');
    console.log(`To: ${POLICE_NUMBER}`);
    console.log(`Message: ${message}`);
    
    const response = await fetch(`${SMS_SERVER_URL}/send-sms`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        to: POLICE_NUMBER,
        message: message
      })
    });
    
    const data = await response.json();
    
    if (data.success) {
      console.log('✅ REAL SMS SENT SUCCESSFULLY!');
      console.log('Message ID:', data.messageId);
      console.log('Status:', data.status);
      
      return {
        success: true,
        message: 'Real SMS sent successfully via Twilio',
        messageId: data.messageId,
        timestamp: new Date().toISOString()
      };
    } else {
      console.error('❌ SMS Server Error:', data.error);
      throw new Error(data.message);
    }
    
  } catch (error) {
    console.error('❌ Error sending SMS:', error);
    
    // Check if it's a connection error
    if (error.message.includes('fetch')) {
      return {
        success: false,
        message: 'SMS Server not running - Start backend server first',
        error: error.message,
        timestamp: new Date().toISOString()
      };
    }
    
    return {
      success: false,
      message: `SMS sending failed: ${error.message}`,
      error: error.message,
      timestamp: new Date().toISOString()
    };
  }
};

// For production use - this would be called from your backend
export const sendTwilioSMS = async (message) => {
  // This is how you would implement it on the backend:
  /*
  const twilio = require('twilio');
  const client = twilio(TWILIO_CONFIG.accountSid, TWILIO_CONFIG.authToken);
  
  try {
    const messageResponse = await client.messages.create({
      body: message,
      from: TWILIO_CONFIG.fromNumber,
      to: TWILIO_CONFIG.toNumber
    });
    
    return {
      success: true,
      messageId: messageResponse.sid,
      status: messageResponse.status
    };
  } catch (error) {
    throw new Error(`Twilio SMS failed: ${error.message}`);
  }
  */
};
