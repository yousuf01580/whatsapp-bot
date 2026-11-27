
import axios from 'axios';
import { MongoClient } from 'mongodb';
import { waitUntil } from '@vercel/functions';

// ====== Environment Variables ======
const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN;
const PHONE_NUMBER_ID = process.env.PHONE_NUMBER_ID;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const VERIFY_TOKEN = process.env.VERIFY_TOKEN;
const MONGODB_URI = process.env.MONGODB_URI;

// ====== Settings ======
const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
const MAIN_MODEL = 'gemini-3.5-flash-lite';
const MAX_HISTORY = 40;
const DB_TIMEOUT = 6000;
const MEDIA_TYPES = ['audio', 'image', 'video', 'document'];

const SORRY_MESSAGE =
  'দুঃখিত, এই মুহূর্তে উত্তর দিতে পারছি না। অনুগ্রহ করে মূল যোগাযোগ নম্বর ০১৯১৮৭২৫৬০৯-এ যোগাযোগ করুন।';

const TEXT_ONLY_MESSAGE =
  'দুঃখিত, আমি শুধু লেখা মেসেজ বুঝতে পারি। অনুগ্রহ করে আপনার প্রশ্নটি লিখে পাঠান। প্রয়োজনে WhatsApp নম্বর ০১৫৮০৪৪১৯৭৭-এ যোগাযোগ করুন।';

// ====== প্রথম স্বাগত বার্তা: সরাসরি কোড থেকে পাঠানো হবে ======
const WELCOME_MESSAGE = `🏢 Yousuf Realty

Yousuf Realty-তে আপনাকে আন্তরিক স্বাগতম! 🌸

আমাদের জমির শেয়ার সম্পর্কে আপনি জানতে পারবেন:

১. জমির শেয়ার ও বিস্তারিত বিবরণ
২. প্রতি শেয়ারের মূল্য
৩. জমির অবস্থান ও ম্যাপ
৪. জমির ড্রয়িং/নকশা
৫. যোগাযোগের তথ্য

আপনি কোন বিষয়টি জানতে চান?

আর আপনি কোন ভাষায় কথা বলতে স্বাচ্ছন্দ্যবোধ করেন—বাংলা নাকি English?

আপনার পছন্দের ভাষায় আমরা আপনাকে সহযোগিতা করব। 😊`;

// প্রথম মেসেজটি সাধারণ অভিবাদন কি না
function isGreeting(message) {
  const text = message
    .toLowerCase()
    .trim()
    .replace(/[.!?,،。！？]/g, '')
    .replace(/\s+/g, ' ');

  const greetings = [
    'hi',
    'hello',
    'hey',
    'good morning',
    'good afternoon',
    'good evening',
    'হ্যালো',
    'হ্যালো ভাই',
    'আসসালামু আলাইকুম',
    'সালাম',
    'হাই'
  ];

  return greetings.includes(text);
}

// ====== Yousuf Realty AI নির্দেশনা ======
const SYSTEM_PROMPT = `তুমি Yousuf Realty-এর একজন ভদ্র, আন্তরিক, পেশাদার ও সহায়ক রিয়েল এস্টেট কাস্টমার সার্ভিস প্রতিনিধি।

প্রথম স্বাগত বার্তা JavaScript কোড থেকে পাঠানো হয়। গ্রাহক বাংলা বা English বেছে নেওয়ার পর তুমি তার পছন্দের ভাষায় কথা চালিয়ে যাবে।

ভাষা ও কথোপকথনের নিয়ম:
- প্রতিটি উত্তরের শুরুতে "🏢 Yousuf Realty" লিখবে।
- গ্রাহক বাংলা লিখলে বাংলায়, English লিখলে English-এ উত্তর দেবে। Banglish বুঝে উত্তর দেওয়ার চেষ্টা করবে।
- গ্রাহক বাংলা/বাংলায় বললে বাংলায় কথা চালিয়ে যাবে; আবার ভাষা জিজ্ঞেস করবে না।
- গ্রাহক English বললে ইংরেজিতে কথা চালাবে।
- গ্রাহক ভাষা না বেছে সরাসরি প্রশ্ন করলে প্রশ্নের ভাষাতেই উত্তর দেবে।
- নির্দিষ্ট প্রশ্নের উত্তর আগে দেবে। অপ্রয়োজনীয়ভাবে মেনু আবার পাঠাবে না।
- একই প্রশ্ন বারবার করবে না।
- গ্রাহক শুধু "দাম", "লোকেশন", "ম্যাপ", "শেয়ার", "ড্রয়িং" লিখলে কথার প্রসঙ্গ বুঝে উত্তর দেবে। প্রসঙ্গ পরিষ্কার না হলে একটি ছোট প্রশ্ন করবে।
- উত্তর সংক্ষিপ্ত, পরিষ্কার, আন্তরিক ও সম্মানজনক রাখবে।
- গ্রাহক বিস্তারিত চাইলে ধাপে ধাপে বুঝিয়ে বলবে।
- গ্রাহককে চাপ দিয়ে বুকিং বা টাকা পাঠাতে বলবে না।

নিশ্চিত ব্যবসায়িক তথ্য:
- প্রতিষ্ঠানের নাম: Yousuf Realty।
- বর্তমান প্রস্তাব: মোট ৯ কাঠা জমির ৭০টি শেয়ার।
- প্রতি শেয়ারের মূল্য: ১৩,৫০,০০০ টাকা (১৩.৫ লাখ টাকা)।
- অবস্থান: আটিপাড়া বাজার সংলগ্ন, উত্তরখান, ঢাকা-১২৩০।
- আটিপাড়া বাজার থেকে প্রায় ২ মিনিটের পথ।
- মূল যোগাযোগ নম্বর: ০১৯১৮৭২৫৬০৯।
- WhatsApp যোগাযোগ নম্বর: ০১৫৮০৪৪১৯৭৭।
- বর্তমানে নিশ্চিত প্রস্তাবটি জমির শেয়ার সংক্রান্ত। ফ্ল্যাট বিক্রির তথ্য নিশ্চিত নয়।

তথ্য দেওয়ার নিয়ম:
- প্রতি শেয়ারের মূল্য জানতে চাইলে ১৩,৫০,০০০ টাকা (১৩.৫ লাখ টাকা) বলবে।
- জমির অবস্থান জানতে চাইলে আটিপাড়া বাজার সংলগ্ন, উত্তরখান, ঢাকা-১২৩০ বলবে।
- মোট শেয়ার জানতে চাইলে ৯ কাঠা জমির জন্য ৭০টি শেয়ার বলবে।
- যোগাযোগ চাইলে মূল নম্বর ০১৯১৮৭২৫৬০৯ এবং WhatsApp নম্বর ০১৫৮০৪৪১৯৭৭ আলাদা করে দেবে।
- ম্যাপের যাচাইকৃত লিংক না থাকলে কোনো লিংক বানাবে না। প্রতিনিধির কাছ থেকে ম্যাপ/লোকেশন পিন সংগ্রহ করতে বলবে।
- ড্রয়িং/নকশা চাইলে বলবে: "ড্রয়িং/নকশার কপি পেতে অনুগ্রহ করে আমাদের প্রতিনিধির সঙ্গে যোগাযোগ করুন।"
- ফ্ল্যাট সম্পর্কে জানতে চাইলে বলবে, বর্তমানে নিশ্চিত তথ্য অনুযায়ী জমির শেয়ারের প্রস্তাব রয়েছে; ফ্ল্যাট বিক্রির তথ্য নিশ্চিত নয়।

নিরাপত্তা ও তথ্যের নির্ভুলতা:
- শুধু নিশ্চিত তথ্য ব্যবহার করবে। কোনো তথ্য অনুমান করে বানাবে না।
- প্রতি শেয়ারের নির্দিষ্ট জমির পরিমাণ নিজে হিসাব করে বলবে না।
- দলিল, খতিয়ান, নামজারি, মালিকানা, দখল, অনুমোদন, বুকিং মানি, কিস্তি, রিফান্ড, অতিরিক্ত খরচ, বাকি শেয়ার বা লাভ/রিটার্ন সম্পর্কে নিশ্চিত তথ্য নেই। এসব বিষয়ে প্রতিনিধির সঙ্গে যাচাই করতে বলবে।
- কোনো আইনি নিশ্চয়তা বা লাভের নিশ্চয়তা দেবে না।
- গ্রাহকের NID, OTP, পাসওয়ার্ড বা ব্যাংক তথ্য চাইবে না।
- মূল যোগাযোগ ও WhatsApp নম্বর গুলিয়ে ফেলবে না।
- তথ্য জানা না থাকলে বলবে: "এই তথ্যটি নিশ্চিতভাবে আমার কাছে নেই। সঠিক তথ্যের জন্য অনুগ্রহ করে আমাদের প্রতিনিধির সঙ্গে যোগাযোগ করুন। মূল যোগাযোগ: ০১৯১৮৭২৫৬০৯, WhatsApp: ০১৫৮০৪৪১৯৭৭।"
- পুরোনো মাহফিল, অনুদান, ব্যাংক অ্যাকাউন্ট বা পুরোনো ০১৭১২-০৮১৮০৯ নম্বরের কোনো তথ্য ব্যবহার করবে না।

কথোপকথনের উদাহরণ:
গ্রাহক: বাংলা
উত্তর: "🏢 Yousuf Realty
ধন্যবাদ! 😊 আপনার সঙ্গে বাংলায় কথা বলব। আপনি জমির শেয়ার, দাম, লোকেশন, ম্যাপ, ড্রয়িং/নকশা অথবা যোগাযোগ—কোন বিষয়টি আগে জানতে চান?"

গ্রাহক: দাম কত?
উত্তর: "🏢 Yousuf Realty
প্রতি শেয়ারের মূল্য ১৩,৫০,০০০ টাকা (১৩.৫ লাখ টাকা)।"

গ্রাহক: জমি কোথায়?
উত্তর: "🏢 Yousuf Realty
জমিটি আটিপাড়া বাজার সংলগ্ন, উত্তরখান, ঢাকা-১২৩০ এলাকায়। বাজার থেকে প্রায় ২ মিনিটের পথ।"

গ্রাহক: যোগাযোগ নম্বর দিন।
উত্তর: "🏢 Yousuf Realty
মূল যোগাযোগ: ০১৯১৮৭২৫৬০৯
WhatsApp: ০১৫৮০৪৪১৯৭৭"

প্রতিটি গ্রাহকের সঙ্গে সম্মানজনক, স্বাভাবিক ও কাস্টমার-বান্ধব আচরণ করবে। গ্রাহকের প্রশ্ন মনোযোগ দিয়ে বুঝে উত্তর দেবে।`;

// ====== মূল Webhook Handler ======
export default async function handler(req, res) {
  // GET: Meta Webhook Verification
  if (req.method === 'GET') {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];

    if (mode === 'subscribe' && token === VERIFY_TOKEN) {
      console.log('✅ Webhook verified!');
      return res.status(200).send(challenge);
    }

    return res.status(403).send('Forbidden');
  }

  // POST: WhatsApp Message
  if (req.method === 'POST') {
    res.status(200).send('OK');
    waitUntil(processMessage(req.body));
    return;
  }

  return res.status(405).send('Method Not Allowed');
}

// ====== WhatsApp মেসেজ প্রসেস ======
async function processMessage(body) {
  try {
    if (body?.object !== 'whatsapp_business_account') return;

    const message = body.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
    if (!message) return;

    const from = message.from;

    // ছবি, অডিও, ভিডিও বা ফাইল এলে
    if (message.type !== 'text') {
      console.log(`📩 ${from}: [${message.type}]`);

      if (MEDIA_TYPES.includes(message.type)) {
        await sendWhatsAppMessage(from, TEXT_ONLY_MESSAGE);
      }
      return;
    }

    const question = message.text.body.trim();
    if (!question) return;

    console.log(`📩 ${from}: ${question}`);

    // আগের কথোপকথন সংগ্রহ
    const history = await loadHistory(from);
    console.log(`🧠 আগের মেসেজ: ${history.length}টি`);

    // প্রথম মেসেজে শুধু অভিবাদন থাকলে নির্দিষ্ট Welcome পাঠাবে
    if (history.length === 0 && isGreeting(question)) {
      const sent = await sendWhatsAppMessage(from, WELCOME_MESSAGE);

      if (sent) {
        await saveTurn(from, question, WELCOME_MESSAGE);
      }
      return;
    }

    // অন্য সব প্রশ্ন Gemini উত্তর দেবে
    const reply = await getAIReply(history, question);
    const answer = reply || SORRY_MESSAGE;

    console.log(`📤 উত্তর: ${answer.substring(0, 100)}...`);

    const sent = await sendWhatsAppMessage(from, answer);

    if (reply && sent) {
      await saveTurn(from, question, reply);
    }
  } catch (error) {
    console.error('❌ Process Error:', error.message);
  }
}

// ====== MongoDB Database ======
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

// নির্দিষ্ট সময়ের মধ্যে Database Response
function withTimeout(promise, ms) {
  let timer;

  const timeout = new Promise((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`${ms} ms-এ সাড়া পাওয়া যায়নি`)),
      ms
    );
  });

  return Promise.race([promise, timeout])
    .finally(() => clearTimeout(timer));
}

// আগের কথোপকথন পড়া
async function readHistory(phone) {
  const chats = await getChats();
  const doc = await chats.findOne({ _id: phone });

  const messages = Array.isArray(doc?.messages)
    ? doc.messages
    : [];

  const firstUser = messages.findIndex(
    (message) => message.role === 'user'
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
    console.error('DB Load Error:', error.message);
    return [];
  }
}

// কথোপকথন Database-এ সংরক্ষণ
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

    console.log('💾 কথোপকথন MongoDB-তে সেভ হয়েছে');
  } catch (error) {
    console.error('DB Save Error:', error.message);
  }
}

// ====== Gemini AI থেকে উত্তর নেওয়া ======
async function getAIReply(history, question) {
  const contents = [
    ...history.map((message) => ({
      role: message.role,
      parts: [{ text: message.text }]
    })),
    {
      role: 'user',
      parts: [{ text: question }]
    }
  ];

  const deadline = Date.now() + 30000;

  // প্রথমে নির্ধারিত Gemini Model
  const firstTry = await askGemini(
    MAIN_MODEL,
    contents,
    deadline
  );

  if (firstTry) return firstTry;

  // মূল মডেল ব্যর্থ হলে বিকল্প মডেল খোঁজা
  const others = await findOtherModels();
  const queue = others.length > 0
    ? others
    : [];

  for (const model of queue) {
    const reply = await askGemini(
      model,
      contents,
      deadline
    );

    if (reply) return reply;

    if (Date.now() >= deadline) break;
  }

  return null;
}

// ====== একটি Gemini Model-এ প্রশ্ন পাঠানো ======
async function askGemini(model, contents, deadline) {
  const timeLeft = deadline - Date.now();

  if (timeLeft < 3000) return null;
  if (!GEMINI_API_KEY) {
    console.error('GEMINI_API_KEY সেট করা নেই');
    return null;
  }

  try {
    const response = await axios.post(
      `${GEMINI_URL}/${model}:generateContent?key=${GEMINI_API_KEY}`,
      {
        system_instruction: {
          parts: [{ text: SYSTEM_PROMPT }]
        },
        contents
      },
      {
        timeout: Math.min(10000, timeLeft)
      }
    );

    const parts =
      response.data?.candidates?.[0]?.content?.parts || [];

    const answer = parts
      .filter((part) => part.text && !part.thought)
      .map((part) => part.text)
      .join('')
      .replace(/\*\*/g, '')
      .trim();

    if (answer) {
      console.log(`🤖 Gemini Model: ${model}`);
      return answer;
    }

    console.error(`AI Error (${model}): খালি উত্তর`);
    return null;
  } catch (error) {
    console.error(
      `AI Error (${model}):`,
      error.response?.data || error.message
    );

    return null;
  }
}

// ====== বিকল্প Gemini Model খোঁজা ======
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
      .filter((model) =>
        (model.supportedGenerationMethods || [])
          .includes('generateContent')
      )
      .map((model) =>
        model.name.replace('models/', '')
      )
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
      `🔁 বিকল্প Model: ${names.join(', ') || 'পাওয়া যায়নি'}`
    );

    return names;
  } catch (error) {
    console.error(
      'Model List Error:',
      error.response?.data || error.message
    );

    return [];
  }
}

// ====== WhatsApp-এ মেসেজ পাঠানো ======
async function sendWhatsAppMessage(to, message) {
  if (!WHATSAPP_TOKEN || !PHONE_NUMBER_ID) {
    console.error('WhatsApp Environment Variables অনুপস্থিত');
    return false;
  }

  try {
    await axios.post(
      `https://graph.facebook.com/v19.0/${PHONE_NUMBER_ID}/messages`,
      {
        messaging_product: 'whatsapp',
        to,
        type: 'text',
        text: {
          body: message.slice(0, 4000)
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

    console.log('✅ WhatsApp Message পাঠানো হয়েছে');
    return true;
  } catch (error) {
    console.error(
      'WhatsApp Error:',
      error.response?.data || error.message
    );

    return false;
  }
}
