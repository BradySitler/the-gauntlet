export type RuleItem = { text: string; sub?: RuleItem[] };
export type RuleSection = { id: string; title: string; blurb: string; items: RuleItem[] };

export const QUICK_RULES = [
  { time: "11:59 PM", text: "Send the photo by midnight on the day you hide her" },
  { time: "NOW", text: "Tossed into a room? Send the photo immediately" },
  { time: "1 HR", text: "Last day: send the photo within the hour" },
  { time: "7:00 PM", text: "Overtime starts on the last day. Tagging is live" },
];

export const RULES: RuleSection[] = [
  {
    id: "players",
    title: "Players",
    blurb: "Glinda only visits the people who are in the game.",
    items: [
      { text: "You can ONLY hide her inside of players' things, NOT in people's things who aren't playing." },
      { text: "The current players are listed on the roster below." },
    ],
  },
  {
    id: "game",
    title: "The Game",
    blurb: "She wants to see the world, one bag at a time.",
    items: [
      {
        text: "Glinda is a funny little princess who is obsessed with exploration and wants to be in everyone's stuff. Whoever has her has to put her in another person's things.",
        sub: [
          {
            text: "Dorms",
            sub: [
              { text: "Hidden in a particular person's stuff: it is THAT PERSON'S." },
              { text: "Thrown in, or in a common spot both people use: it is BOTH PEOPLE'S." },
            ],
          },
          {
            text: "Apartments",
            sub: [
              { text: "Hidden in a particular person's stuff: it is YOURS." },
              { text: "Thrown in, or in a common spot both people use: it is BOTH PEOPLE'S." },
              { text: "In the common area, kitchen, living room, etc.: it is BOTH PEOPLE'S." },
            ],
          },
          { text: "Inside apartments, backpacks, cars, bags, etc. If you have to put it INSIDE of something, it counts." },
          { text: "OUTSIDE of apartments, like porches, doors, hallways or balconies, does not count." },
        ],
      },
      { text: "When she is found, take a picture of her in the position she was found. She is photogenic; wherever she is, she looks good." },
      {
        text: "After the picture, you have the hot potato and must pass her to another person's belongings. Once the transfer is made, the picture must be sent by 11:59 PM the day you hide her.",
        sub: [
          { text: "If you TOSS her into a room, the picture must be sent IMMEDIATELY." },
          { text: "On the LAST DAY, the picture must be sent WITHIN THE HOUR of hiding her." },
        ],
      },
      {
        text: "Whoever has her when the month is over has to carry her around campus and show her all the sights.",
        sub: [
          { text: "You HAVE TO carry her around the first school day. Forget, and another day is added: two days." },
          { text: "Put her on the desk of every class you have that day so she gets some good knowledge." },
          { text: "Keep her on your person when walking anywhere, where she can see everything around her." },
        ],
      },
      { text: "After her long day, Glinda needs rest: you cannot hide her that first day. After midnight, she is ready to explore again." },
    ],
  },
  {
    id: "overtime",
    title: "Overtime",
    blurb: "7:00 PM on the last day. Glinda is in a mania.",
    items: [
      { text: "Overtime begins at 7:00 PM on the last day of the month." },
      {
        text: "In Overtime, Glinda wants to go EVERYWHERE: if you tag another person with her, ownership passes to them.",
        sub: [
          { text: "The tagged person waits until the previous caretaker takes a picture and sends it in the group chat. Send it immediately after tagging." },
          {
            text: "NO TAG BACKS. Glinda doesn't want to go back to her previous owner.",
            sub: [{ text: "But if you HIDE her, so the person DOESN'T SEE IT, it is fair game." }],
          },
        ],
      },
    ],
  },
  {
    id: "gm",
    title: "Game Master",
    blurb: "When in doubt, ask before you hide.",
    items: [
      { text: "If you're about to hide her and aren't sure it's allowed, ask the Game Master privately first for a clear ruling." },
      { text: "Disputes and broken rules are settled by the Game Master. Punishments are up to the GM, and you do not want that smoke." },
    ],
  },
];

export const LOCATION_SUGGESTIONS = [
  "Backpack",
  "Backpack main pocket",
  "Bag",
  "Purse",
  "Car",
  "Dorm room",
  "Dorm common spot",
  "Apartment bedroom",
  "Apartment common area",
  "Kitchen",
  "Bathroom",
  "Closet",
  "Desk drawer",
  "Coat pocket",
  "Tossed into room",
];
