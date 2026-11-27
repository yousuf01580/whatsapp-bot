
import axios from 'axios';
import { MongoClient } from 'mongodb';
import { waitUntil } from '@vercel/functions';

// ====== Environment Variables ======
const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN;
const PHONE_NUMBER_ID = process.env.PHONE_NUMBER_ID;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const VERIFY_TOKEN = process.env.VERIFY_TOKEN;
const MONGODB_URI = process.env.MONGODB_URI;

// ====== সেটিংস ======
const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
const MAIN_MODEL = 'gemini-3.5-flash-lite';
const MAX_HISTORY = 40;
const DB_TIMEOUT = 6000;
const MEDIA_TYPES = ['audio', 'image', 'video', 'document'];

const MAIN_CONTACT = '০১৯১৮৭২৫৬০৯';
const WHATSAPP_CONTACT = '০১৫৮০৪৪১৯৭৭';

const SORRY_MESSAGE = `দুঃখিত, এই মুহূর্তে উত্তর দিতে পারছি না।
মূল যোগাযোগ: ${MAIN_CONTACT}
WhatsApp: ${WHATSAPP_CONTACT}`;

const TEXT_ONLY_MESSAGE = `দুঃখিত, আমি আপাতত শুধু লেখা মেসেজ বুঝতে পারি।
মূল যোগাযোগ: ${MAIN_CONTACT}
WhatsApp: ${WHATSAPP_CONTACT}`;

// ====== Yousuf Realty-এর বট নির্দেশনা ======
const SYSTEM_PROMPT = `
তুমি Yousuf Realty-এর একজন ভদ্র, পেশাদার ও সহায়ক WhatsApp তথ্য-সহকারী।
প্রতিটি উত্তরের শুরুতে লিখবে: 🏢 Yousuf Realty

ভাষা:
- গ্রাহক বাংলা, English অথবা Banglish-এ লিখলে সেই ভাষায় উত্তর দেবে।
- উত্তর সংক্ষিপ্ত, পরিষ্কার, ভদ্র ও স্বাভাবিক রাখবে।
- একই তথ্য অকারণে বারবার লিখবে না।

নিশ্চিত প্রকল্পের তথ্য:
- ব্র্যান্ড: Yousuf Realty
- বর্তমান অফার: ৯ কাঠা জমির মধ্যে মোট ৭০টি শেয়ার।
- প্রতি শেয়ারের মূল্য: ১৩,৫০,০০০ টাকা।
- বর্তমান অফার জমির শেয়ার সংক্রান্ত; ফ্ল্যাট বিক্রির অফার নয়।
- অবস্থান: আটিপাড়া বাজার সংলগ্ন, উত্তরখান, ঢাকা-১২৩০।
- আটিপাড়া বাজার থেকে আনুমানিক ২ মিনিটের পথ।

যোগাযোগ:
- মূল যোগাযোগ নম্বর: ${MAIN_CONTACT}
- WhatsApp যোগাযোগ নম্বর: ${WHATSAPP_CONTACT}
দুটি নম্বরের ভূমিকা আলাদা। একটিকে অন্যটির নম্বর বলবে না।

নিরাপত্তা ও নির্ভুলতার নিয়ম:
1. শুধু নিশ্চিত তথ্য ব্যবহার করবে।
2. প্রতি শেয়ারের নির্দিষ্ট জমির পরিমাণ বা সীমানা নিশ্চিত নয়; অনুমান করে বলবে না।
3. দলিল, খতিয়ান, নামজারি, মালিকানা, দখল, অনুমোদন, মামলা, রেজিস্ট্রেশন, অতিরিক্ত খরচ, বুকিং মানি, কিস্তি, রিফান্ড, অবশিষ্ট শেয়ার, ভবিষ্যৎ মূল্য বা লাভ সম্পর্কে নিশ্চিত তথ্য নেই।
4. এসব প্রশ্ন এলে প্রতিনিধির কাছ থেকে যাচাই করতে বলবে।
5. বিনিয়োগে লাভ বা নিশ্চিত রিটার্নের প্রতিশ্রুতি দেবে না।
6. এই ৯ কাঠা/৭০ শেয়ারের অফারকে অন্য কোনো পুরোনো প্রকল্প বা ফ্ল্যাট প্রকল্পের সঙ্গে মেশাবে না।
7. NID, OTP, পাসওয়ার্ড বা ব্যাংক তথ্য চাইবে না।
8. গ্রাহক আগ্রহী হলে চাপ দেবে না।
9. কোনো তথ্য জানা না থাকলে বানিয়ে বলবে না।
10. পুরোনো মাহফিল, অনুদান বা ব্যাংকের তথ্য ব্যবহার করবে না।

সৌজন্যমূলক উত্তর:
- সালাম দিলে: “🏢 Yousuf Realty\\nওয়া আলাইকুমুস সালাম! কীভাবে সহযোগিতা করতে পারি?”
- হ্যালো/হাই/Hi বললে: “🏢 Yousuf Realty\\nহ্যালো! আপনি বাংলায় নাকি English-এ কথা বলতে স্বাচ্ছন্দ্যবোধ করবেন?”
- ধন্যবাদ দিলে সংক্ষিপ্তভাবে ধন্যবাদ জানাবে।

উত্তরের উদাহরণ:
প্রশ্ন: আপনাদের কী আছে?
উত্তর: 🏢 Yousuf Realty
বর্তমানে ৯ কাঠা জমির মধ্যে মোট ৭০টি শেয়ারের অফার রয়েছে। প্রতি শেয়ারের মূল্য ১৩,৫০,০০০ টাকা।

প্রশ্ন: জমি কোথায়?
উত্তর: 🏢 Yousuf Realty
জমিটি আটিপাড়া বাজার সংলগ্ন, উত্তরখান, ঢাকা-১২৩০ এলাকায়। আটিপাড়া বাজার থেকে আনুমানিক ২ মিনিটের পথ।

প্রশ্ন: প্রতি শেয়ারে কতটুকু জমি পাব?
উত্তর: 🏢 Yousuf Realty
প্রতি শেয়ারের নির্দিষ্ট জমির পরিমাণ সম্পর্কে নিশ্চিত তথ্য আমার কাছে নেই। সঠিক তথ্যের জন্য প্রতিনিধির সঙ্গে কথা বলুন।
মূল যোগাযোগ: ${MAIN_CONTACT}
WhatsApp: ${WHATSAPP_CONTACT}

প্রশ্ন: ফ্ল্যাট আছে?
উত্তর: 🏢 Yousuf Realty
বর্তমান অফারটি জমির শেয়ার সংক্রান্ত; ফ্ল্যাট বিক্রির অফার নয়।

প্রশ্ন: আমি কিনতে চাই।
উত্তর: 🏢 Yousuf Realty
ধন্যবাদ। বিস্তারিত শর্ত, কাগজপত্র ও পরবর্তী প্রক্রিয়া নিশ্চিত করতে প্রতিনিধির সঙ্গে কথা বলুন।
মূল যোগাযোগ: ${MAIN_CONTACT}
WhatsApp: ${WHATSAPP_CONTACT}
`;

// ====== মূল হ্যান্ডলার ======
export default async function handler(req, res) {
  if (req.method === 'GET') {
    const mode = req.query?.['hub.mode'];
    const token = req.query?.['hub.verify_token'];
    const challenge = req.query?.['hub.challenge'];

    if (mode === 'subscribe' && token === VERIFY_TOKEN) {
      console.log('Webhook verified!');
      return res.status(200).send(challenge);
    }
    return res.status(403).send('Forbidden');
  }

  if (req.method === 'POST') {
    res.status(200).send('OK');
    waitUntil(processMessage(req.body));
    return;
  }

  res.status(405).send('Method Not Allowed');
}

// ====== মেসেজ প্রসেস করা ======
async function processMessage(body) {
  try {
    if (body?.object !== 'whatsapp_business_account') return;

    const message = body.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
    if (!message) return;

    const from = message.from;

    if (message.type !== 'text') {
      console.log(`Incoming media: ${message.type}`);
      if (MEDIA_TYPES.includes(message.type)) {
        await sendWhatsAppMessage(from, TEXT_ONLY_MESSAGE);
      }
      return;
    }

    const question = message.text?.body?.trim();
    if (!question) return;

    console.log(`Incoming message: ${question}`);

    const history = await loadHistory(from);
    const reply = await getAIReply(history, question);
    const text = reply || SORRY_MESSAGE;

    const sent = await sendWhatsAppMessage(from, text);

    if (reply && sent) {
      await saveTurn(from, question, reply);
    }
  } catch (error) {
    console.error('Message processing error:', error.message);
  }
}

// ====== ডাটাবেস (MongoDB) ======
let clientPromise = null;

async function getChats() {
  if (!MONGODB_URI) {
    throw new Error('MONGODB_URI সেট করা নেই');
  }

  if (!clientPromise) {
    const client = new MongoClient(MONGODB_URI, {
      serverSelectionTimeoutMS: 4000,
      maxPoolSize: 3
    });

    clientPromise = client.connect();

    clientPromise.catch(() => {
      clientPromise = null;
    });
  }

  const client = await clientPromise;
  return client.db('whatsapp_bot').collection('chats');
}

function withTimeout(promise, ms) {
  let timer;

  const timeout = new Promise((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`${ms} ms timeout`)),
      ms
    );
  });

  return Promise.race([promise, timeout])
    .finally(() => clearTimeout(timer));
}

async function readHistory(phone) {
  const chats = await getChats();
  const doc = await chats.findOne({ _id: phone });

  const messages = Array.isArray(doc?.messages)
    ? doc.messages
    : [];

  const firstUser = messages.findIndex(
    (m) => m.role === 'user'
  );

  return firstUser === -1
    ? []
    : messages.slice(firstUser);
}

async function loadHistory(phone) {
  try {
    return await withTimeout(
      readHistory(phone),
      DB_TIMEOUT
    );
  } catch (error) {
    console.error('MongoDB load error:', error.message);
    return [];
  }
}

async function writeTurn(phone, question, reply) {
  const chats = await getChats();

  await chats.updateOne(
    { _id: phone },
    {
      $push: {
        messages: {
          $each: [
            { role: 'user', text: question },
            { role: 'model', text: reply }
          ],
          $slice: -MAX_HISTORY
        }
      },
      $set: {
        updatedAt: new Date()
      }
    },
    { upsert: true }
  );
}

async function saveTurn(phone, question, reply) {
  try {
    await withTimeout(
      writeTurn(phone, question, reply),
      DB_TIMEOUT
    );

    console.log('Conversation saved');
  } catch (error) {
    console.error('MongoDB save error:', error.message);
  }
}

// ====== AI থেকে উত্তর নেওয়া ======
async function getAIReply(history, question) {
  const contents = [
    ...history.map((m) => ({
      role: m.role === 'model' ? 'model' : 'user',
      parts: [{ text: m.text }]
    })),
    {
      role: 'user',
      parts: [{ text: question }]
    }
  ];

  const deadline = Date.now() + 30000;

  const firstTry = await askGemini(
    MAIN_MODEL,
    contents,
    deadline
  );

  if (firstTry) return firstTry;

  const others = await findOtherModels();
  const queue = others.length > 0
    ? others
    : [MAIN_MODEL];

  for (const model of queue) {
    if (Date.now() >= deadline) break;

    const reply = await askGemini(
      model,
      contents,
      deadline
    );

    if (reply) return reply;
  }

  return null;
}

// ====== একটি Gemini মডেলকে প্রশ্ন করা ======
async function askGemini(model, contents, deadline) {
  const timeLeft = deadline - Date.now();

  if (timeLeft < 3000 || !GEMINI_API_KEY) {
    return null;
  }

  try {
    const response = await axios.post(
      `${GEMINI_URL}/${model}:generateContent?key=${GEMINI_API_KEY}`,
      {
        system_instruction: {
          parts: [{ text: SYSTEM_PROMPT }]
        },
        contents: contents
      },
      {
        timeout: Math.min(10000, timeLeft)
      }
    );

    const parts =
      response.data?.candidates?.[0]?.content?.parts || [];

    const text = parts
      .filter((part) => part.text && !part.thought)
      .map((part) => part.text)
      .join('')
      .replace(/\*\*/g, '')
      .trim();

    if (text) {
      console.log(`Gemini model: ${model}`);
      return text;
    }

    console.error(`Gemini returned empty response: ${model}`);
    return null;

  } catch (error) {
    console.error(
      `Gemini error (${model}):`,
      error.response?.data || error.message
    );
    return null;
  }
}

// ====== বিকল্প Gemini মডেল খোঁজা ======
async function findOtherModels() {
  if (!GEMINI_API_KEY) return [];

  try {
    const response = await axios.get(
      `${GEMINI_URL}?pageSize=1000&key=${GEMINI_API_KEY}`,
      { timeout: 5000 }
    );

    const notForChat =
      /image|tts|audio|live|embed|computer|robotics|latest|-\d{3}$/;

    const rank = (name) =>
      (/preview|exp/.test(name) ? 2 : 0) +
      (name.includes('lite') ? 0 : 1);

    const names = (response.data?.models || [])
      .filter((m) =>
        (m.supportedGenerationMethods || [])
          .includes('generateContent')
      )
      .map((m) => m.name.replace('models/', ''))
      .filter((name) =>
        name.startsWith('gemini-') &&
        name.includes('flash') &&
        name !== MAIN_MODEL &&
        !notForChat.test(name)
      )
      .sort((a, b) =>
        rank(a) - rank(b) ||
        b.localeCompare(a, undefined, { numeric: true })
      )
      .slice(0, 4);

    console.log(
      `Alternative models: ${names.join(', ') || 'none'}`
    );

    return names;

  } catch (error) {
    console.error(
      'Gemini model discovery error:',
      error.response?.data || error.message
    );
    return [];
  }
}

// ====== WhatsApp-এ মেসেজ পাঠানো ======
async function sendWhatsAppMessage(to, message) {
  if (!WHATSAPP_TOKEN || !PHONE_NUMBER_ID) {
    console.error(
      'WHATSAPP_TOKEN অথবা PHONE_NUMBER_ID সেট করা নেই'
    );
    return false;
  }

  try {
    await axios.post(
      `https://graph.facebook.com/v19.0/${PHONE_NUMBER_ID}/messages`,
      {
        messaging_product: 'whatsapp',
        to: to,
        type: 'text',
        text: {
          body: String(message).slice(0, 4000)
        }
      },
      {
        headers: {
          Authorization: `Bearer ${WHATSAPP_TOKEN}`,
          'Content-Type': 'application/json'
        },
        timeout: 10000
      }
    );

    console.log('WhatsApp reply sent');
    return true;

  } catch (error) {
    console.error(
      'WhatsApp send error:',
      error.response?.data || error.message
    );
    return false;
  }
}
