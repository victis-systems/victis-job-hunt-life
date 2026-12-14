/*
 * Job Hunt Life: the built-in help. Starter lines for a resume, common skills, cover letter starters, interview
 * checklists and videos to learn from. All of it ships with the app and works offline. Nothing here is AI.
 */
(function (root) {
  "use strict";

  // Lines a person can tap to add under a job, grouped by the kind of work. Plain words, action first.
  var DUTIES = [
    { id: "retail", name: "Store or cashier", lines: [
      "Helped customers find what they needed and answered questions",
      "Ran the register and handled cash and card payments accurately",
      "Stocked shelves and kept the sales floor clean and organized",
      "Counted the drawer at the start and end of each shift",
      "Handled returns and exchanges politely",
      "Opened and closed the store on my own",
    ] },
    { id: "food", name: "Restaurant or food", lines: [
      "Took orders and served food quickly during busy rushes",
      "Prepared food following recipes and food safety rules",
      "Kept the kitchen, dining room and bathrooms clean",
      "Worked the drive-through window and handled payments",
      "Washed dishes and kept the line stocked",
      "Trained new team members on the menu and the register",
    ] },
    { id: "warehouse", name: "Warehouse or factory", lines: [
      "Picked, packed and shipped orders to meet daily targets",
      "Loaded and unloaded trucks safely",
      "Kept count of stock and reported shortages",
      "Followed safety rules and kept my area clean",
      "Ran a pallet jack and other warehouse equipment",
      "Checked products for damage before they shipped",
    ] },
    { id: "cleaning", name: "Cleaning or janitorial", lines: [
      "Cleaned offices, restrooms and common areas on a set schedule",
      "Used cleaning chemicals safely and followed labels",
      "Mopped, swept, vacuumed and buffed floors",
      "Emptied trash and recycling and kept supplies stocked",
      "Reported repairs and safety problems to the supervisor",
      "Worked on my own with little supervision",
    ] },
    { id: "driving", name: "Driving or delivery", lines: [
      "Delivered orders on time to homes and businesses",
      "Planned routes to save time and fuel",
      "Kept a clean driving record",
      "Loaded and secured items so they arrived safely",
      "Collected signatures and payments and kept records",
      "Did daily safety checks on my vehicle",
    ] },
    { id: "care", name: "Caregiving or childcare", lines: [
      "Helped clients with daily tasks like meals, dressing and moving around",
      "Watched children and kept them safe, fed and busy",
      "Kept notes on care and shared them with families",
      "Gave reminders for medicine on schedule",
      "Kept homes clean and safe",
      "Stayed calm and patient in hard moments",
    ] },
    { id: "building", name: "Construction or trades", lines: [
      "Helped skilled workers with building and repair jobs",
      "Used hand and power tools safely",
      "Moved and set up materials and cleaned the job site",
      "Read simple plans and measurements",
      "Followed job site safety rules and wore safety gear",
      "Finished jobs on time and checked my own work",
    ] },
    { id: "office", name: "Office or front desk", lines: [
      "Answered phones and greeted visitors",
      "Scheduled appointments and kept calendars up to date",
      "Typed letters and entered data on the computer",
      "Filed papers and kept records organized",
      "Handled customer questions by phone and email",
      "Ordered office supplies",
    ] },
    { id: "nojob", name: "No paid work yet", lines: [
      "Helped care for younger brothers and sisters after school",
      "Volunteered at a food bank sorting and handing out food",
      "Did yard work and odd jobs for neighbors",
      "Babysat for families in my neighborhood",
      "Worked on a team project at school and finished it on time",
      "Helped run a fundraiser at church or school",
    ] },
  ];

  var SKILLS = [
    "Customer service", "Cash handling", "Point of sale (POS)", "Reliable and on time", "Teamwork", "Works well alone",
    "Safety rules", "Cleaning", "Stocking and inventory", "Food safety", "Forklift", "Pallet jack", "Lifting 50 lbs",
    "Valid driver's license", "Clean driving record", "Basic computer skills", "Email and texting", "Microsoft Word",
    "Spreadsheets", "Bilingual", "Problem solving", "Learns quickly", "Patient and calm", "Caring for others",
    "Hand and power tools", "Organized", "Answering phones", "Scheduling",
  ];

  var CERTS = [
    "Food handler card", "Forklift certified", "CPR and First Aid", "OSHA 10", "Valid driver's license", "CDL",
    "ServSafe", "Security guard license", "CNA", "Flagger certification",
  ];

  /**
   * Cover letter starters. {name}, {role}, {company}, {skills}, {lastJob} and {to} are filled from the person's
   * resume and the job, and the person edits the rest.
   */
  var LETTERS = [
    { id: "standard", name: "Standard", about: "For most jobs. Short and to the point.", body:
      "Dear {to},\n\n" +
      "I'm writing to apply for the {role} job at {company}. I'm a hard worker who shows up on time and learns fast, and I'd like to bring that to your team.\n\n" +
      "{lastJob}I'm good at {skills}.\n\n" +
      "I'm available to start soon and can work the hours you need. Thank you for your time. I'd be glad to talk about how I can help.\n\n" +
      "Sincerely,\n{name}" },
    { id: "first", name: "First job", about: "When you don't have paid work to point to yet.", body:
      "Dear {to},\n\n" +
      "I'd like to apply for the {role} job at {company}. This would be my first paid job, and I'm ready to work hard and learn.\n\n" +
      "I've built good habits helping at home, at school and in my community. I'm good at {skills}, and people can count on me to do what I say I'll do.\n\n" +
      "I can start right away and I'm open to the hours you need. Thank you for considering me.\n\n" +
      "Sincerely,\n{name}" },
    { id: "return", name: "Coming back or changing jobs", about: "After time away from work, or moving into new work.", body:
      "Dear {to},\n\n" +
      "I'm applying for the {role} job at {company}. I'm ready to get back to work and I'm excited about this kind of work.\n\n" +
      "{lastJob}Along the way I've become good at {skills}, and those carry over well to this job.\n\n" +
      "I'm ready to start, eager to learn your way of doing things, and glad to answer any questions. Thank you for your time.\n\n" +
      "Sincerely,\n{name}" },
  ];

  // What to do before an interview. Shown on a job once it reaches the interview stage.
  var INTERVIEW_STEPS = [
    "Look up the company and what it does",
    "Plan your ride so you arrive 10 minutes early",
    "Bring two copies of your resume",
    "Practice saying who you are in two or three sentences",
    "Have one question ready to ask them",
    "Lay out clean, neat clothes the night before",
  ];

  // Plain YouTube search links (no player, no YouTube code in the app). They open in the phone's browser.
  var VIDEOS = [
    { name: "How to answer \"Tell me about yourself\"", url: "https://www.youtube.com/results?search_query=how+to+answer+tell+me+about+yourself+entry+level" },
    { name: "Common interview questions for entry level jobs", url: "https://www.youtube.com/results?search_query=common+interview+questions+entry+level+jobs" },
    { name: "Writing a resume with no experience", url: "https://www.youtube.com/results?search_query=how+to+write+a+resume+with+no+experience" },
    { name: "How to follow up after you apply", url: "https://www.youtube.com/results?search_query=how+to+follow+up+after+a+job+application" },
    { name: "What to wear to a job interview", url: "https://www.youtube.com/results?search_query=what+to+wear+to+a+job+interview+entry+level" },
    { name: "How to talk about pay in an interview", url: "https://www.youtube.com/results?search_query=how+to+talk+about+pay+in+a+job+interview" },
  ];

  /*
   * Interview practice. Every question here ships with the app. {company} and {role} are filled from the job.
   * story: the answer is a short story (what happened, what you did, how it turned out).
   * names: a good answer names the company or the job.
   * about: the answer says what kind of worker the person is, so the writing helper can tighten it.
   */
  var QUESTIONS = {
    general: [
      { id: "g-about", q: "Tell me about yourself.", about: true, tip: "Three short parts: the work you've done, what you're good at, and why you want this job. Keep it to about a minute." },
      { id: "g-why", q: "Why do you want to work at {company}?", names: true, tip: "Name one real thing about this company or this job, then say how you'd fit." },
      { id: "g-hire", q: "Why should we hire you?", about: true, tip: "Pick two things you're good at that this job needs, and give one short example." },
      { id: "g-strength", q: "What are you good at?", about: true, tip: "Pick one or two things, and say where you used them." },
      { id: "g-weak", q: "What is something you're working on getting better at?", tip: "Pick something real but small, and say what you're doing about it." },
      { id: "g-problem", q: "Tell me about a time something went wrong and how you fixed it.", story: true, tip: "What happened, what you did, and how it turned out. Work, school or home all count." },
      { id: "g-team", q: "Tell me about a time you worked with other people to get something done.", story: true, tip: "Say what the job was, what your part was, and how it turned out." },
      { id: "g-left", q: "Why did you leave your last job?", tip: "Short and true. No hard words about a past boss. End with what you want next." },
      { id: "g-gap", q: "What have you been doing since your last job?", tip: "Say it plainly: caring for family, school, looking for work. Then say you're ready now." },
      { id: "g-hours", q: "What days and hours can you work?", tip: "Be clear and honest. Say the days and hours you can work, and anything you can't." },
      { id: "g-ride", q: "How will you get to work on time?", tip: "Say how you get there and your backup plan if that falls through." },
      { id: "g-pay", q: "What pay are you looking for?", tip: "It's fine to ask what the job pays first. If you say a number, give a range you'd really accept." },
      { id: "g-start", q: "When can you start?", tip: "Give a real date. If you need to give notice at another job, say so." },
      { id: "g-year", q: "Where do you see yourself in a year?", tip: "Say you want to be good at this job and take on more. Keep it about this company." },
    ],
    // Picked by the job title, or by the posting when one is pasted.
    kinds: [
      { id: "retail", name: "Store or cashier", words: "cashier|retail|store|sales|stock|clerk|merchandis|grocery|shop", list: [
        { id: "k-retail-1", q: "A customer can't find what they want and you're busy. What do you do?", tip: "Say you'd stop, help them or get someone who can, then go back to your task." },
        { id: "k-retail-2", q: "What would you do if your register came up short?", tip: "Say you'd count again, tell the manager right away, and never hide it." },
        { id: "k-retail-3", q: "How do you handle a customer who is upset about a return?", story: true, tip: "Stay calm, listen, follow the store's rules, and get a manager when you need one." },
        { id: "k-retail-4", q: "It's slow and there are no customers. What do you do?", tip: "Name real things: straighten shelves, restock, clean, ask what needs doing." },
      ] },
      { id: "food", name: "Restaurant or food", words: "cook|server|waiter|waitress|barista|dishwash|kitchen|restaurant|food|crew|host|busser|drive-?thr|prep", list: [
        { id: "k-food-1", q: "How do you keep up when there's a rush?", story: true, tip: "Say how you stay calm, keep moving, and talk to your team." },
        { id: "k-food-2", q: "What do you know about keeping food safe?", tip: "Wash hands, keep hot food hot and cold food cold, clean as you go. Name a food handler card if you have one." },
        { id: "k-food-3", q: "A customer says their order is wrong. What do you do?", tip: "Say sorry, fix it fast, and tell a manager if it needs more." },
        { id: "k-food-4", q: "Are you OK with cleaning, like bathrooms, floors and trash?", tip: "A plain yes goes a long way here." },
      ] },
      { id: "warehouse", name: "Warehouse or factory", words: "warehouse|picker|packer|forklift|loader|material handler|assembl|factory|production|shipping|receiving|machine operator", list: [
        { id: "k-warehouse-1", q: "This job has daily targets. How do you keep your pace up for a whole shift?", tip: "Talk about steady work, not rushing, and taking care of your body." },
        { id: "k-warehouse-2", q: "What would you do if you saw someone working in an unsafe way?", tip: "Say you'd speak up or tell a lead. Safety first is the answer they want." },
        { id: "k-warehouse-3", q: "Have you used a pallet jack, a scanner or a forklift?", tip: "Say what you've used. If you haven't, say you learn equipment fast and follow training." },
        { id: "k-warehouse-4", q: "How do you make sure you pick or pack the right item?", tip: "Check the label or number twice, and fix mistakes before they ship." },
      ] },
      { id: "cleaning", name: "Cleaning or janitorial", words: "clean|janitor|custodian|housekeep|porter|maid", list: [
        { id: "k-cleaning-1", q: "How do you make sure nothing gets missed when you clean?", tip: "Talk about working the same order every time and checking your own work." },
        { id: "k-cleaning-2", q: "You'd often work alone. How do you stay on task?", tip: "Say you like a list, keep to the schedule, and don't need watching." },
        { id: "k-cleaning-3", q: "What do you know about using cleaning chemicals safely?", tip: "Read labels, never mix them, wear gloves, keep them away from food and children." },
        { id: "k-cleaning-4", q: "What would you do if you found something valuable while cleaning?", tip: "Hand it in right away and tell your supervisor." },
      ] },
      { id: "driving", name: "Driving or delivery", words: "driver|delivery|courier|route|cdl|truck", list: [
        { id: "k-driving-1", q: "Tell me about your driving record.", tip: "Be honest. If there's a ticket, say when it was and that it hasn't happened since." },
        { id: "k-driving-2", q: "You're running late on a route. What do you do?", tip: "Drive safely, call ahead, and tell dispatch. Never speed to make up time." },
        { id: "k-driving-3", q: "How do you keep track of deliveries and paperwork?", tip: "Say how you check each stop off and keep signatures or photos." },
        { id: "k-driving-4", q: "What do you check on a vehicle before you drive it?", tip: "Tires, lights, mirrors, fluids, and anything that looks wrong gets reported." },
      ] },
      { id: "care", name: "Caregiving or childcare", words: "caregiver|care aide|home health|cna|nanny|childcare|daycare|babysit|sitter|aide|companion", list: [
        { id: "k-care-1", q: "Why do you want to do care work?", tip: "A true, short reason, with one time you cared for someone." },
        { id: "k-care-2", q: "What would you do if the person you care for refused to eat or take medicine?", tip: "Stay calm, try again gently, never force, and tell the family or your supervisor." },
        { id: "k-care-3", q: "How do you stay patient on a hard day?", story: true, tip: "One real example of staying calm works best." },
        { id: "k-care-4", q: "What would you do in an emergency?", tip: "Call 911 first, stay with the person, then call the family or your supervisor." },
      ] },
      { id: "building", name: "Construction or trades", words: "labor|construction|carpent|paint|roof|landscap|plumb|electric|helper|apprentice|maintenance|handyman|mechanic|install", list: [
        { id: "k-building-1", q: "What tools have you used?", tip: "List the hand and power tools you know. Say you ask before using one you don't." },
        { id: "k-building-2", q: "Are you OK working outside in heat, cold and rain?", tip: "A plain yes, and one time you did it." },
        { id: "k-building-3", q: "What does working safely on a job site mean to you?", tip: "Safety gear, watching out for others, and speaking up about hazards." },
        { id: "k-building-4", q: "How do you take direction from a lead who is very busy?", tip: "Listen once, repeat it back, do it, then ask what's next." },
      ] },
      { id: "office", name: "Office or front desk", words: "reception|front desk|office|admin|clerical|data entry|call cent|customer service rep|assistant|secretary|scheduler", list: [
        { id: "k-office-1", q: "How do you greet someone who walks in while the phone is ringing?", tip: "Smile at the visitor, answer the phone, ask one of them to hold a moment." },
        { id: "k-office-2", q: "What computer programs have you used?", tip: "Name them: email, Word, spreadsheets, a scheduling or register system." },
        { id: "k-office-3", q: "How do you keep things straight when you have many small tasks?", tip: "Talk about a list, doing the urgent thing first, and checking things off." },
        { id: "k-office-4", q: "How do you handle private information?", tip: "Keep it to yourself, lock the screen, and share only with people who should have it." },
      ] },
    ],
    // Picked by words in the job title or the pasted posting.
    topics: [
      { id: "t-cash", words: "cash|register|drawer|payments?", q: "Have you handled cash before? How do you keep your count right?", tip: "Count it back out loud, keep bills in order, and count the drawer at the start and end." },
      { id: "t-lift", words: "lift|lbs|pounds|heavy|on your feet|standing", q: "This job has lifting and long hours on your feet. Are you OK with that?", tip: "Be honest. If yes, say where you've done it before." },
      { id: "t-shifts", words: "weekends?|nights?|evenings?|overnight|holidays?|early morning|flexible schedule|rotating", q: "Can you work nights, weekends and holidays?", tip: "Say exactly what you can do. A clear answer beats a yes you can't keep." },
      { id: "t-busy", words: "fast[- ]paced|busy|rush|deadlines?|targets?|quota|high[- ]volume", q: "How do you handle it when it gets very busy?", story: true, tip: "One real time it got busy, what you did, and how it turned out." },
      { id: "t-customers", words: "customers?|guests?|clients?|patients?|residents?", q: "Tell me about a time you helped someone who was upset.", story: true, tip: "You listened, stayed calm, fixed what you could, and got help for the rest." },
      { id: "t-team", words: "team", q: "What do you do when a coworker isn't doing their share?", tip: "Say you'd keep doing your part, offer help, and talk to the lead only if it keeps up." },
      { id: "t-safety", words: "safety|osha|ppe|hazard", q: "What does working safely mean to you?", tip: "Follow the rules, wear the gear, keep your area clean, and speak up." },
      { id: "t-computer", words: "computer|excel|typing|software|data entry|point of sale|pos system", q: "What computers or systems have you used at work?", tip: "Name what you've used, and say you pick up new systems quickly." },
      { id: "t-phone", words: "phones?|calls", q: "How do you sound friendly and clear on the phone?", tip: "Smile when you talk, say your name, repeat back what they asked for." },
      { id: "t-license", words: "licen[sc]e|driving record|vehicle|transportation", q: "Do you have a valid license and a way to get here every day?", tip: "Answer plainly, and name your backup plan." },
      { id: "t-reliable", words: "reliable|punctual|attendance|on time|dependable", q: "How was your attendance at your last job or school?", tip: "Be honest. If it was good, say so with a number: \"I missed two days in a year.\"" },
      { id: "t-lead", words: "train|lead|supervis", q: "Have you ever trained or led other people?", story: true, tip: "Showing a new person the ropes counts. Say what you taught and how they did." },
      { id: "t-check", words: "background check|drug (test|screen)|screening", q: "This job has a background check or a drug test. Is that OK with you?", tip: "Answer honestly. If something will come up, say it in a sentence and say what's changed." },
      { id: "t-learn", words: "no experience|will train|entry[- ]level|training provided", q: "This would be new work for you. How do you learn something new?", story: true, tip: "One time you learned something fast: who showed you, how you practiced, how it went." },
    ],
    ask: [
      { id: "a-day", q: "What does a normal day in this job look like?" },
      { id: "a-hours", q: "What days and hours would I work, and how far ahead is the schedule posted?" },
      { id: "a-train", q: "What does training look like in the first week?" },
      { id: "a-best", q: "What do your best workers in this job do well?" },
      { id: "a-grow", q: "Is there a chance to pick up more hours or move up?" },
      { id: "a-first", q: "What should I wear or bring on my first day?" },
      { id: "a-next", q: "When will I hear back, and who should I follow up with?" },
    ],
  };

  function hasWords(words, text) {
    try { return new RegExp("(^|[^a-z])(" + words + ")", "i").test(text); } catch (e) { return false; }
  }
  function fillQuestion(q, job) {
    var company = String((job && job.company) || "").trim() || "this company";
    var role = String((job && job.role) || "").trim() || "this job";
    return { id: q.id, q: q.q.replace(/\{company\}/g, company).replace(/\{role\}/g, role), tip: q.tip || "", story: !!q.story, names: !!q.names, about: !!q.about };
  }

  /**
   * The questions for one job, picked on the phone from the job title, and from the posting when one is pasted.
   * job: { company, role, posting, ownQs: [{ id, q }] }.
   * Returns { general, role, ask, own }, each a list of { id, q, tip, story, names, about }.
   */
  function interviewQuestions(job) {
    job = job || {};
    var title = String(job.role || "").toLowerCase();
    var text = title + "\n" + String(job.posting || "").toLowerCase();
    var role = [];
    QUESTIONS.kinds.forEach(function (k) {
      if (hasWords(k.words, title)) k.list.forEach(function (q) { role.push(q); });
    });
    // No kind fits the title: let the posting pick one, so a pasted posting still gets fitting questions.
    if (!role.length) {
      QUESTIONS.kinds.forEach(function (k) {
        if (!role.length && hasWords(k.words, text)) k.list.forEach(function (q) { role.push(q); });
      });
    }
    QUESTIONS.topics.forEach(function (t) {
      if (hasWords(t.words, text)) role.push(t);
    });
    var own = (Array.isArray(job.ownQs) ? job.ownQs : []).filter(function (o) { return o && o.id && String(o.q || "").trim(); })
      .map(function (o) { return { id: String(o.id), q: String(o.q).trim(), tip: "", story: false, names: false, about: false }; });
    return {
      general: QUESTIONS.general.map(function (q) { return fillQuestion(q, job); }),
      role: role.slice(0, 12).map(function (q) { return fillQuestion(q, job); }),
      ask: QUESTIONS.ask.map(function (q) { return fillQuestion(q, job); }),
      own: own,
    };
  }

  function countWords(text) {
    var t = String(text || "").trim();
    return t ? t.split(/\s+/).length : 0;
  }

  /**
   * A quick check of a practice answer, done on the phone by plain rules. It isn't AI and nothing is sent.
   * Returns { words, seconds, good: [..], add: [..] } in plain sentences.
   */
  function checkAnswer(text, question, job) {
    var t = String(text || "").trim();
    var low = t.toLowerCase();
    var q = question || {};
    var words = countWords(t);
    var seconds = Math.max(5, Math.round(words / 2.5 / 5) * 5);
    var out = { words: words, seconds: seconds, good: [], add: [] };
    if (!words) { out.seconds = 0; out.add.push("Write a few sentences first, the way you'd say them out loud."); return out; }

    if (words < 25) out.add.push("It's short. Aim for three or four sentences.");
    else if (words <= 160) out.good.push("A good length to say out loud, about " + seconds + " seconds.");
    else out.add.push("It's long to say out loud, about " + seconds + " seconds. Aim for a minute or less.");

    var example = /\b(for example|for instance|one time|once,|when i|last (year|month|week|summer|job)|at my last|at my old|i (helped|fixed|trained|ran|handled|worked|stocked|cleaned|built|delivered|served|learned|organized|led|made|solved|stayed|covered|showed|taught|took care|counted|drove|cooked|opened|closed))\b/.test(low);
    if (example) out.good.push("You gave a real example.");
    else if (!/^a-/.test(String(q.id || ""))) out.add.push("Add one real example: what happened, what you did, how it turned out.");

    if (q.story) {
      if (/\b(so|because|which meant|as a result|in the end|that way|after that|since then|now)\b/.test(low)) out.good.push("You said how it turned out.");
      else out.add.push("End with how it turned out.");
    }

    if (/\d|\b(two|three|four|five|six|seven|eight|nine|ten|twenty|years?|months?|weeks?|every day|each shift)\b/.test(low)) out.good.push("You used a number or a length of time. That makes it stick.");
    else out.add.push("A number helps if you have one: how long, how many, how often.");

    if (q.names) {
      var company = String((job && job.company) || "").trim().toLowerCase();
      var role = String((job && job.role) || "").trim().toLowerCase();
      if ((company && low.indexOf(company) >= 0) || (role && low.indexOf(role) >= 0)) out.good.push("You named the company or the job.");
      else out.add.push("Say the company's name, or one thing you know about it.");
    }

    if (/\b(hate[ds]?|stupid|idiots?|lazy|terrible|awful|worst|jerks?|sucks?|sucked|unfair|toxic|bad (boss|manager))\b/.test(low)) {
      out.add.push("Leave out hard words about a past job or boss. Say what you want next.");
    }
    if (/\b(i guess|i don'?t know|kind of|sort of|maybe|probably)\b/.test(low)) {
      out.add.push("Drop words like \"I guess\" and \"kind of\". Say it plainly.");
    }
    return out;
  }

  var api = {
    DUTIES: DUTIES, SKILLS: SKILLS, CERTS: CERTS, LETTERS: LETTERS, INTERVIEW_STEPS: INTERVIEW_STEPS, VIDEOS: VIDEOS,
    QUESTIONS: QUESTIONS, interviewQuestions: interviewQuestions, checkAnswer: checkAnswer, countWords: countWords,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.JobHelp = api;
})(typeof window !== "undefined" ? window : this);
