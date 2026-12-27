/* ============================================================
   EDIT ME: all the words and photos on the front page live here.
   ============================================================ */

// Each line is one chatbox page: [who is talking, what they say]. Keep them short!
const DIALOGUE = {
    // Shown the first time you walk in: how everything works
    howto: [
        ["", "Welcome to the tavern! Left-click things in the room to interact with them."],
        ["", "Right-click for more options, like Examine. The top left corner names whatever you point at."],
        ["", "Click Jonathan to talk, or use the tabs up top for Projects, Skills and Blog."],
    ],
    // Same, for phones and tablets
    howtoTouch: [
        ["", "Welcome to the tavern! Tap things in the room to interact with them."],
        ["", "Hold your finger on something for more options. Drag sideways to look around the room."],
        ["", "Tap Jonathan to talk, or use the tabs up top for Projects, Skills and Blog."],
    ],
    // When someone talks to you before reading the instructions. After that it goes straight to the options
    welcome: [
        ["Jonathan", "Hey there, welcome to my tavern! Come in and warm yourself by the fire."],
        ["Jonathan", "What would you like to know?"],
    ],
    who: [
        ["Jonathan", "Hey, my name is Jonathan, and I'm a Computer Science student at UCF."],
        ["Jonathan", "I'm passionate about learning new software, languages, tools, the list goes on"],
        ["Jonathan", "All I need is a ThinkPad, airpods, and I'm set."],
    ],
    why: [
        ["Jonathan", "I love learning. It's what gets me out of bed every day, and it's why I chose this field."],
        ["Jonathan", "There are millions of problems waiting to be solved, from websites that load too slowly to back ends that can't keep up."],
        ["Jonathan", "I want to be the person who fixes them, and make a real impact, one problem at a time."],
    ],
    project: [
        ["Jonathan", "Highkey, just this portfolio. For now."],
        ["Jonathan", "You're standing in it! I'm building it with HTML, CSS, JavaScript and Three.js."],
    ],
    // THE SECRET VAULT (type the riddle's answer into the PC to get in)
    vault: [
        ["", "The floor slides open and you tumble into a hidden vault. You found the secret!"],
        ["", "Look around, open the chest, and take the ladder when you want to go back up."],
    ],
    treasure: [
        ["", "The chest creaks open..."],
        ["", "You found: 1 x Bragging Rights. Very few adventurers ever make it down here."],
        ["", "Tell Jonathan you spoke the snake's tongue. That's how a real adventurer says hello."],
    ],
    snake: [["Python", "Ssso, you ssspeak my language. The treasure is yoursss."]],
    fire: [["", "You warm your hands by the fire. You feel a little better."]],
};

// The "Select an Option" menu
const CHOICES = [
    { text: "Who are you?", talk: "who" },
    { text: "Why do you code?", talk: "why" },
    { text: "What's your current project?", talk: "project" },
];

// YOUR JOKES. A "Tell me a joke" option shows up in the menu once there is at least one.
// One-liner:            "The whole joke.",
// Setup and punchline:  ["The setup...", "The punchline!"],
const JOKES = [

];

// Yellow text over your head. One shows up each time someone talks to you. Add as many as you like.
const SHOUTS = [
    "Welcome!",
    "Click around!",
    "Make yourself at home!",
    "Try the jukebox!",
    "There's more to find in here!",
    "Nice to see you!",
    "My favorite movie is The Amazing Spider-Man. Andrew Garfield my goat.",
    "My trombone is one of my prized possessions ",
    "Have you tried Old School Runescape, it get's addicting. Fast.",
    "Have you tried Hades... Holy crap.",
    
];
const SHOUT_FOR = 4;      // seconds it stays up

// THE STICKY NOTE on the login screen: "things i will do".
// Write between the quotes, about 18 letters each so it fits. An empty line shows as a blank to fill in.
// Did one? Change false to true and its box gets a check mark.
const STICKY_NOTE = [
    { text: "", done: false },
    { text: "", done: false },
    { text: "", done: false },
];

// THE BOOKSHELF. One line per book, for example:
//     { title: "Book title", author: "Author" },
const BOOKS = {
    reading: [
        { title: "The Toll", author: "Neal Shusterman" },
    ],
    read: [
        { title: "Scythe", author: "Neal Shusterman" },
        { title: "Thunderhead", author: "Neal Shusterman" },
        { title: "Dry", author: "Neal and Jarrod Shusterman" },
        { title: "Fahrenheit 451", author: "Ray Bradbury" },
        { title: "Framed" },
    ],
    backlog: [
        { title: "Red Rising", author: "Pierce Brown" },
        { title: "A Mind for Numbers", author: "Barbara Oakley" },
        { title: "Rising Thunder", author: "Neal Shusterman" },
        { title: "Gleanings", author: "Neal Shusterman" },
    ],
};

// The photo in the vault's picture frame. Empty = a heart is shown instead
const GIRLFRIEND_PHOTO = "";

// THE JUKEBOX AND THE PC show live Spotify and Steam data once that is set up (see LIVE-DATA.md).
// Until then, or if it ever breaks, they show these lists instead:
//     { title: "Song", artist: "Artist" },
const MY_MUSIC = [

];
//     "Game name",
const MY_GAMES = [

];
const LIVE_DATA_URL = "https://raw.githubusercontent.com/Joduce/Joduce.github.io/live-data/live.json";

// The code on the PC's screen
const PC_CODE = `while (awake) {
    learn();
    build();
    if (stuck) takeABreak();
}`;

// tiny = 64x64 version that hangs on the tavern wall (built in so it works offline)
const PHOTOS = [
    { src: "./Images/web/Abuela.jpg", caption: "Me and Abuela",
      tiny: "data:image/jpeg;base64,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" },
    { src: "./Images/web/KNIGHTHAKCS.jpg", caption: "Knight Hacks IX",
      tiny: "data:image/jpeg;base64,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" },
    { src: "./Images/web/ITH.jpg", caption: "In the Heights pit orchestra",
      tiny: "data:image/jpeg;base64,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" },
    { src: "./Images/web/myPeople.jpg", caption: "Halloween 2026",
      tiny: "data:image/jpeg;base64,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" },
];
