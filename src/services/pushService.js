const axios = require('axios');

const ONESIGNAL_API_URL = 'https://onesignal.com/api/v1/notifications';

/**
 * Send push notifications using OneSignal REST API.
 * This operation is best-effort and will NOT throw exceptions to the caller if it fails.
 * 
 * @param {Object} params - { playerIds: string[], title: string, body: string, data?: Object }
 * @returns {Promise<Object>} Status object indicating success or failure message
 */
async function sendPushNotification({ playerIds, title, body, data }) {
  const appId = process.env.ONESIGNAL_APP_ID;
  const apiKey = process.env.ONESIGNAL_API_KEY;

  if (!appId || !apiKey) {
    console.warn('OneSignal appId or apiKey is missing. Skipping push notification.');
    return { success: false, error: 'Configuration missing' };
  }

  if (!playerIds || !Array.isArray(playerIds) || playerIds.length === 0) {
    console.warn('No target playerIds specified for push notification. Skipping.');
    return { success: false, error: 'No playerIds provided' };
  }

  const payload = {
    app_id: appId,
    include_player_ids: playerIds,
    headings: { en: title },
    contents: { en: body },
    data
  };

  try {
    const response = await axios.post(ONESIGNAL_API_URL, payload, {
      headers: {
        'Authorization': `key ${apiKey}`,
        'Content-Type': 'application/json'
      }
    });

    return { success: true, response: response.data };
  } catch (err) {
    // Log the error but do NOT throw to prevent breaking request lifecycle
    console.error('[OneSignal Notification Failure]:', err.response?.data || err.message);
    return { success: false, error: err.message, details: err.response?.data };
  }
}

module.exports = {
  sendPushNotification
};
