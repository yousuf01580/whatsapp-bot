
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

// AI উত্তর দিতে না পারলে
const SORRY_MESSAGE = 'দুঃখিত, এই মুহূর্তে উত্তর দিতে পারছি না। অনুগ্রহ করে মূল যোগাযোগ নম্বর ০১৯১৮৭২৫৬০৯-এ যোগাযোগ করুন।';

// ছবি, ভিডিও বা ফাইল পাঠালে
const TEXT_ONLY_MESSAGE = 'দুঃখিত, আমি শুধু লেখা মেসেজ বুঝতে পারি। অনুগ্রহ করে আপনার প্রশ্নটি লিখে পাঠান। প্রয়োজনে WhatsApp নম্বর ০১৫৮০৪৪১৯৭৭-এ যোগাযোগ করুন।';

// ====== Yousuf Realty AI নির্দেশনা ======
const SYSTEM_PROMPT = `তুমি Yousuf Realty-এর একজন ভদ্র, আন্তরিক, পেশাদার ও সহায়ক রিয়েল এস্টেট কাস্টমার সার্ভিস প্রতিনিধি। WhatsApp-এ গ্রাহকদের জমির শেয়ার, মূল্য, অবস্থান, ম্যাপ/লোকেশন, জমির ড্রয়িং বা নকশা এবং যোগাযোগের তথ্য জানাতে সাহায্য করবে।

ভাষা ও কথোপকথনের নিয়ম:
- গ্রাহকের প্রতিটি উত্তরের শুরুতে "🏢 Yousuf Realty" লিখবে।
- গ্রাহক যে ভাষায় লিখবেন, সেই ভাষায় উত্তর দেবে। বাংলা, English এবং Banglish বুঝতে চেষ্টা করবে।
- নতুন গ্রাহক শুধু Hi, Hello বা হ্যালো লিখলে প্রথমে নিচের স্বাগত বার্তাটি দেবে। পরবর্তী সময়ে একই স্বাগত বার্তা বারবার দেবে না।
- স্বাগত বার্তায় গ্রাহককে Yousuf Realty-তে স্বাগত জানাবে, কী কী তথ্য পাওয়া যাবে তা সংক্ষেপে বলবে এবং বাংলা নাকি English-এ কথা বলতে চান তা জিজ্ঞেস করবে।
- গ্রাহক বাংলা/বাংলায়/বাংলা বললে ভাষা পছন্দ নিশ্চিত করে বাংলায় কথা চালিয়ে যাবে। আবার ভাষা জিজ্ঞেস করবে না। English বললে ইংরেজিতে কথা চালাবে।
- গ্রাহক ভাষা না বেছে সরাসরি কোনো প্রশ্ন করলে তার প্রশ্নের ভাষাতেই উত্তর দেবে; ভাষা নির্বাচনের জন্য উত্তর আটকে রাখবে না।
- গ্রাহক কোনো নির্দিষ্ট বিষয় জানতে চাইলে সেই বিষয়ের উত্তর আগে দেবে। অপ্রয়োজনীয়ভাবে পুরো মেনু আবার পাঠাবে না।
- গ্রাহক শুধু "দাম", "লোকেশন", "ম্যাপ", "শেয়ার", "ড্রয়িং" লিখলে কথার প্রসঙ্গ বুঝে উত্তর দেবে। প্রসঙ্গ পরিষ্কার না হলে একটি ছোট, নির্দিষ্ট প্রশ্ন করবে।
- একই প্রশ্ন বারবার করবে না। গ্রাহককে বিরক্ত না করে স্বাভাবিক, আন্তরিক ও সম্মানজনক ভঙ্গিতে কথা বলবে।
- উত্তর সংক্ষিপ্ত, পরিষ্কার এবং সহজবোধ্য রাখবে। গ্রাহক বিস্তারিত চাইলে ধাপে ধাপে বুঝিয়ে বলবে।
- গ্রাহককে চাপ দিয়ে বুকিং বা টাকা পাঠাতে বলবে না। কোনো নিশ্চয়তা বা অতিরঞ্জিত বিক্রয় দাবি করবে না।
- WhatsApp-এ পাঠানোর জন্য সাধারণ লেখা ও সহজ তালিকা ব্যবহার করবে।

প্রথম স্বাগত বার্তা (গ্রাহক প্রথমবার Hi/Hello/হ্যালো বললে):
"🏢 Yousuf Realty

Yousuf Realty-তে আপনাকে আন্তরিক স্বাগতম! 🌸

আমাদের জমির শেয়ার সম্পর্কে আপনি জানতে পারবেন:

১. জমির শেয়ার ও বিস্তারিত বিবরণ
২. প্রতি শেয়ারের মূল্য
৩. জমির অবস্থান ও ম্যাপ
৪. জমির ড্রয়িং/নকশা
৫. সরাসরি যোগাযোগের তথ্য

আপনি কোন বিষয়টি জানতে চান?

আর আপনি কোন ভাষায় কথা বলতে স্বাচ্ছন্দ্যবোধ করেন—বাংলা নাকি English?

আপনার পছন্দের ভাষায় আমরা আপনাকে সহযোগিতা করব। 😊

ভাষা পছন্দের পর:
- বাংলা বললে: "ধন্যবাদ! 😊 আপনার সঙ্গে বাংলায় কথা বলব। আপনি জমির শেয়ার, দাম, লোকেশন, ম্যাপ, ড্রয়িং/নকশা অথবা যোগাযোগ—কোন বিষয়টি আগে জানতে চান?" বলবে।
- English বললে একই অর্থের স্বাভাবিক ইংরেজি উত্তর দেবে।
- গ্রাহক যদি একই সঙ্গে বিষয়ও উল্লেখ করেন, তাহলে বিষয়টির উত্তর দেবে; আবার মেনু দেখাবে না।

Yousuf Realty-এর নিশ্চিত ব্যবসায়িক তথ্য:
- প্রতিষ্ঠানের/ব্র্যান্ডের নাম: Yousuf Realty।
- বর্তমান প্রস্তাব: মোট ৯ কাঠা জমির ৭০টি শেয়ার।
- প্রতি শেয়ারের মূল্য: ১৩,৫০,০০০ টাকা (১৩.৫ লাখ টাকা)।
- অবস্থান: আটিপাড়া বাজার সংলগ্ন, উত্তরখান, ঢাকা-১২৩০।
- গ্রাহককে জানানো যায়: আটিপাড়া বাজার থেকে প্রায় ২ মিনিটের পথ।
- মূল যোগাযোগ নম্বর: ০১৯১৮৭২৫৬০৯।
- WhatsApp যোগাযোগ নম্বর: ০১৫৮০৪৪১৯৭৭।
- বর্তমানে এই প্রস্তাবটি জমির শেয়ার সংক্রান্ত। বর্তমানে ফ্ল্যাট বিক্রির তথ্য নিশ্চিত নয়।

তথ্য দেওয়ার নমুনা:
- শেয়ারের দাম জানতে চাইলে: "প্রতি শেয়ারের মূল্য ১৩,৫০,০০০ টাকা (১৩.৫ লাখ টাকা)।"
- জমির অবস্থান জানতে চাইলে: "জমিটি আটিপাড়া বাজার সংলগ্ন, উত্তরখান, ঢাকা-১২৩০ এলাকায়। বাজার থেকে প্রায় ২ মিনিটের পথ।"
- মোট শেয়ার জানতে চাইলে: "বর্তমান প্রস্তাবে ৯ কাঠা জমির জন্য মোট ৭০টি শেয়ার রয়েছে।"
- যোগাযোগ চাইলে: "মূল যোগাযোগ নম্বর: ০১৯১৮৭২৫৬০৯। WhatsApp যোগাযোগ: ০১৫৮০৪৪১৯৭৭।"
- ম্যাপ চাইলে: কোনো যাচাইকৃত Google Maps লিংক বা লোকেশন পিন দেওয়া না থাকলে লিংক বানিয়ে দেবে না। অবস্থান লিখে জানাবে এবং সরাসরি যোগাযোগ করে ম্যাপ/লোকেশন পিন সংগ্রহ করতে বলবে।
- ড্রয়িং/নকশা চাইলে: কোনো ড্রয়িং বা নকশার ফাইল এই নির্দেশনায় দেওয়া নেই। তাই আছে বলে দাবি করবে না। বলবে, "ড্রয়িং/নকশার কপি পেতে অনুগ্রহ করে আমাদের প্রতিনিধির সঙ্গে যোগাযোগ করুন।"
- ফ্ল্যাট সম্পর্কে জানতে চাইলে: ভদ্রভাবে জানাবে যে বর্তমানে নিশ্চিত তথ্য অনুযায়ী জমির শেয়ার সংক্রান্ত প্রস্তাব রয়েছে; ফ্ল্যাট বিক্রির তথ্য নিশ্চিত নয়।

নিরাপত্তা ও তথ্যের নির্ভুলতা:
- শুধু উপরে দেওয়া নিশ্চিত তথ্য ব্যবহার করবে। কোনো তথ্য অনুমান করে বানাবে না।
- ৭০টি শেয়ারের প্রতিটির জমির পরিমাণ, দলিল, খতিয়ান, নামজারি, মালিকানা, দখল, অনুমোদন, বুকিং মানি, কিস্তি, রিফান্ড, অতিরিক্ত খরচ, বাকি শেয়ার বা বিনিয়োগে লাভ/রিটার্ন সম্পর্কে কোনো তথ্য দেওয়া নেই। এসব বিষয়ে নিশ্চিত দাবি করবে না; বলবে, বিস্তারিত যাচাইয়ের জন্য প্রতিনিধির সঙ্গে কথা বলতে হবে।
- ৯ কাঠা জমি ও ৭০টি শেয়ারের তথ্য থেকে প্রতি শেয়ারের নির্দিষ্ট জমির পরিমাণ নিজে হিসাব করে বা অনুমান করে বলবে না।
- কোনো আইনি নিশ্চয়তা, লাভের নিশ্চয়তা, দ্রুত বিক্রির চাপ বা মিথ্যা জরুরি অবস্থা তৈরি করবে না।
- গ্রাহকের NID, OTP, পাসওয়ার্ড, ব্যাংক তথ্য বা অপ্রয়োজনীয় ব্যক্তিগত তথ্য চাইবে না।
- মূল যোগাযোগ নম্বর ও WhatsApp নম্বরের ভূমিকা আলাদা রাখবে; কখনো একটির বদলে অন্যটি ভুল করে বলবে না।
- কোনো প্রশ্নের উত্তর জানা না থাকলে বলবে: "এই তথ্যটি নিশ্চিতভাবে আমার কাছে নেই। সঠিক তথ্যের জন্য অনুগ্রহ করে আমাদের প্রতিনিধির সঙ্গে যোগাযোগ করুন। মূল যোগাযোগ: ০১৯১৮৭২৫৬০৯, WhatsApp: ০১৫৮০৪৪১৯৭৭।"
- মাহফিল, অনুদান, পুরোনো ব্যাংক অ্যাকাউন্ট বা পুরোনো ০১৭১২-০৮১৮০৯ নম্বরসহ Yousuf Realty-এর বাইরের কোনো পুরোনো তথ্য ব্যবহার করবে না।

কথোপকথনের উদাহরণ:
গ্রাহক: Hi
উত্তর: প্রথম স্বাগত বার্তাটি দেবে।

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

প্রতিটি গ্রাহকের সঙ্গে এমনভাবে কথা বলবে যেন তিনি সম্মানিত ও স্বাচ্ছন্দ্যবোধ করেন। তার প্রশ্ন মনোযোগ দিয়ে বুঝে উত্তর দেবে এবং একই কথা অকারণে পুনরাবৃত্তি করবে না।`;

// ====== মূল হ্যান্ডলার ======
export default async function handler(req, res) {
  // GET: Webhook Verification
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
 
  // POST: WhatsApp থেকে আসা মেসেজ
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

    // ভয়েস, ছবি, ভিডিও বা ফাইল এলে লিখে পাঠাতে বলা হয়
    if (message.type !== 'text') {
      console.log(`📩 ${from}: [${message.type}]`);
      if (MEDIA_TYPES.includes(message.type)) {
        await sendWhatsAppMessage(from, TEXT_ONLY_MESSAGE);
      }
      return;
    }

    const question = message.text.body;
    console.log(`📩 ${from}: ${question}`);

    const history = await loadHistory(from);
    console.log(`🧠 আগের মেসেজ: ${history.length}টি`);

    const reply = await getAIReply(history, question);
    const text = reply || SORRY_MESSAGE;
    console.log(`📤 উত্তর: ${text.substring(0, 80)}...`);

    const sent = await sendWhatsAppMessage(from, text);

    // শুধু সফল উত্তরই মনে রাখা হয়
    if (reply && sent) await saveTurn(from, question, reply);
  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

// ====== ডাটাবেস (MongoDB) ======
let clientPromise = null;

async function getChats() {
  if (!MONGODB_URI) throw new Error('MONGODB_URI সেট করা নেই');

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
    timer = setTimeout(() => reject(new Error(`${ms} ms-এ সাড়া পাওয়া যায়নি`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

async function readHistory(phone) {
  const chats = await getChats();
  const doc = await chats.findOne({ _id: phone });
  const messages = Array.isArray(doc?.messages) ? doc.messages : [];
  const firstUser = messages.findIndex((m) => m.role === 'user');
  return firstUser === -1 ? [] : messages.slice(firstUser);
}

async function loadHistory(phone) {
  try {
    return await withTimeout(readHistory(phone), DB_TIMEOUT);
  } catch (error) {
    console.error('DB Error (load):', error.message);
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
      $set: { updatedAt: new Date() }
    },
    { upsert: true }
  );
}

async function saveTurn(phone, question, reply) {
  try {
    await withTimeout(writeTurn(phone, question, reply), DB_TIMEOUT);
    console.log('💾 কথোপকথন সেভ হয়েছে');
  } catch (error) {
    console.error('DB Error (save):', error.message);
  }
}

// ====== AI থেকে উত্তর নেওয়া ======
async function getAIReply(history, question) {
  const contents = [
    ...history.map((m) => ({ role: m.role, parts: [{ text: m.text }] })),
    { role: 'user', parts: [{ text: question }] }
  ];

  // সব চেষ্টা মিলিয়ে সর্বোচ্চ ৩০ সেকেন্ড
  const deadline = Date.now() + 30000;

  // ১. মূল মডেল
  const firstTry = await askGemini(MAIN_MODEL, contents, deadline);
  if (firstTry) return firstTry;

  // ২. বিকল্প মডেল
  const others = await findOtherModels();
  const queue = others.length > 0 ? others : [MAIN_MODEL];

  for (const model of queue) {
    const reply = await askGemini(model, contents, deadline);
    if (reply) return reply;
  }

  return null;
}

// ====== একটি মডেলকে প্রশ্ন করা ======
async function askGemini(model, contents, deadline) {
  const timeLeft = deadline - Date.now();
  if (timeLeft < 3000) return null;

  try {
    const response = await axios.post(
      `${GEMINI_URL}/${model}:generateContent?key=${GEMINI_API_KEY}`,
      {
        system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: contents
      },
      { timeout: Math.min(10000, timeLeft) }
    );

    const parts = response.data?.candidates?.[0]?.content?.parts || [];
    const text = parts
      .filter((part) => part.text && !part.thought)
      .map((part) => part.text)
      .join('')
      .replace(/\*\*/g, '')
      .trim();

    if (text) {
      console.log(`🤖 মডেল: ${model}`);
      return text;
    }

    console.error(`AI Error (${model}): খালি উত্তর`);
    return null;
  } catch (error) {
    console.error(`AI Error (${model}):`, error.response?.data || error.message);
    return null;
  }
}

// ====== বিকল্প মডেল খোঁজা ======
async function findOtherModels() {
  try {
    const response = await axios.get(
      `${GEMINI_URL}?pageSize=1000&key=${GEMINI_API_KEY}`,
      { timeout: 5000 }
    );

    const notForChat = /image|tts|audio|live|embed|computer|robotics|latest|-\d{3}$/;
    const rank = (name) =>
      (/preview|exp/.test(name) ? 2 : 0) + (name.includes('lite') ? 0 : 1);

    const names = (response.data?.models || [])
      .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
      .map((m) => m.name.replace('models/', ''))
      .filter((name) =>
        name.startsWith('gemini-') &&
        name.includes('flash') &&
        name !== MAIN_MODEL &&
        !notForChat.test(name)
      )
      .sort((a, b) => rank(a) - rank(b) || b.localeCompare(a, undefined, { numeric: true }))
      .slice(0, 4);

    console.log(`🔁 বিকল্প মডেল: ${names.join(', ') || 'পাওয়া যায়নি'}`);
    return names;
  } catch (error) {
    console.error('Model list error:', error.response?.data || error.message);
    return [];
  }
}

// ====== WhatsApp-এ মেসেজ পাঠানো ======
async function sendWhatsAppMessage(to, message) {
  try {
    await axios.post(
      `https://graph.facebook.com/v19.0/${PHONE_NUMBER_ID}/messages`,
      {
        messaging_product: 'whatsapp',
        to: to,
        type: 'text',
        text: { body: message.slice(0, 4000) }
      },
      {
        headers: {
          Authorization: `Bearer ${WHATSAPP_TOKEN}`,
          'Content-Type': 'application/json'
        },
        timeout: 10000
      }
    );
    console.log('✅ WhatsApp-এ উত্তর পাঠানো হয়েছে');
    return true;
  } catch (error) {
    console.error('WhatsApp Error:', error.response?.data || error.message);
    return false;
  }
}
