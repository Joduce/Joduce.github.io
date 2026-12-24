/* ============================================================
   EDIT ME: the right-click menus in the tavern.
   Every menu starts with the normal click action (Talk-to, Read...) and ends with
   Examine and Cancel. "extra" adds options in between:
       "Verb": "What the chatbox says when you do it."
       "Verb": ["One of these", "is picked", "at random"]
   ============================================================ */
const MENUS = {
    // "Wave-at" and "Tell-joke" (once there are jokes in content.js) are added by tavern.js
    jonathan: {
        examine: "A Computer Science student. Seems friendly.",
        extra: {},
    },
    // "Inspect" (the close-up picture) is added by tavern.js
    thinkpad: {
        use: "You struggle to use the red nub.",
        examine: "Matte black and built like a brick. The red nub is calling to you.",
        extra: {
            "Wiggle-nub": ["You wiggle the red nub. The cursor drifts off to the left, forever.", "You wiggle the red nub. You will never need a mouse again."],
        },
    },
    // "Inspect" (the code and current game) is added by tavern.js
    pc: {
        use: "You open up Steam and see a huge backlog of unplayed games...",
        examine: "The lights make it run faster. Probably.",
        extra: {
            "Type-on": ["You type 'hello world'. It works first try. Suspicious.", "You add a semicolon. 47 errors disappear.", "You close one tab. Only 86 left."],
        },
    },
    jukebox: {
        examine: "It glows, it spins, it makes no sound at all.",
        extra: {
            "Kick": ["You give it a solid kick. Nothing plays, but it felt right.", "You kick the jukebox. Your toe loses 1 HP."],
        },
    },
    // "Take-book" picks a random title from BOOKS in content.js, added by tavern.js
    bookshelf: {
        examine: "A sturdy shelf. The backlog never gets shorter.",
        extra: {},
    },
    painting: {
        examine: "A memory worth framing.",
        extra: {
            "Straighten": ["You straighten the painting. Now all the others look crooked.", "It was already straight. Now it isn't."],
        },
    },
    fireplace: {
        examine: "Nice and toasty.",
        extra: {
            "Poke": ["You poke the logs. A few sparks fly up.", "You poke the fire. It pokes back. Ow."],
        },
    },
    board: {
        examine: "Quests, pinned up and waiting.",
        extra: {
            "Take-note": "You reach for a note, but it's pinned down tight. Try reading the board instead.",
        },
    },
    rack: {
        examine: "Every adventurer starts somewhere.",
        extra: {
            "Take-sword": "You need a higher level to wield this.",
            "Polish": "You polish the shield. You can see your face in it.",
        },
    },
    journal: {
        examine: "The ink is still a little wet.",
        extra: {
            "Smell-pages": "Ahh. Old book smell.",
        },
    },
    // "use" is what a normal click says. A list in [ ] is shown one line after the other
    casserole: {
        use: ["Reminds you of the first time you tasted Ms Christy's cheesy potato casserole.", "HP increases 150%."],
        examine: "Golden, bubbly and loaded with cheese. Someone already took a scoop.",
        extra: {},
    },
    dietcoke: {
        use: "Crisp and ice cold. Your coding speed goes up by 5.",
        examine: "The good stuff. Zero sugar, zero bugs.",
        extra: {
            "Shake": "You shake the can. This will be somebody else's problem.",
        },
    },
    trombone: {
        use: "BWAAAAMP. It was a confident note. It was not the right note.",
        examine: "Shiny, loud, and always in somebody's way.",
        extra: {
            "Empty-spit-valve": "You empty the spit valve onto the floor. Everyone pretends not to notice.",
        },
    },
    sheetmusic: {
        use: "Jonathan's favorite duet, Devil's Waltz.",
        examine: "Covered in pencil marks. Most of them say 'COUNT!'",
        extra: {
            "Turn-page": "You turn the page. It's 32 bars of rest.",
        },
    },
};
