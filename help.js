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

  var api = { DUTIES: DUTIES, SKILLS: SKILLS, CERTS: CERTS, LETTERS: LETTERS, INTERVIEW_STEPS: INTERVIEW_STEPS, VIDEOS: VIDEOS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.JobHelp = api;
})(typeof window !== "undefined" ? window : this);
