// 마음 충돌 엔진 문장 라이브러리: { 충돌: { 겉: [행동 문장] } }. 감정 이름 대신 몸·말·행동으로(engine/mixedheart.js가 고름).
// 충돌: pull-push(끌림↔밀어냄) · hope-hurt(기대↔실망) · own-face(소유↔체면) · lean-doubt(의존↔불신) · misread(상대 마음 착각)
// 겉: plain(그대로) · press(누름) · joke(농담) · flip(뒤집기) · dodge(회피)
export const HEART_LINES = Object.freeze({
  "pull-push": {
    plain: ["Admits being glad to see them, then brings up what still stings in the same breath.", "Moves closer, but the warmth in their voice keeps catching on an old resentment.", "Says plainly they missed them and are still angry — both at once, without choosing."],
    press: ["Keeps answers short and flat, yet doesn't leave and keeps glancing back.", "Holds a neutral face; only their hands betray them, fidgeting whenever the other speaks.", "Stays polite and a little distant, but lingers longer than needed."],
    joke: ["Covers the tension with teasing that has a slightly sharp edge.", "Jokes about the old grievance as if it's nothing, laughing a beat too long.", "Turns every warm moment into a wisecrack before it can get serious."],
    flip: ["Acts cold and dismissive, yet quietly does something considerate for them.", "Snaps at small things while staying right beside them the whole time.", "Insists they don't care, then remembers a tiny detail the other mentioned long ago."],
    dodge: ["Changes the subject abruptly whenever the conversation gets close to what happened.", "Suddenly gets busy with something else when the other tries to talk about it.", "Answers a different question than the one asked, and won't meet their eyes."],
  },
  "hope-hurt": {
    plain: ["Says they expected better from them, voice tight, still hoping to hear a real answer.", "Lays out what hurt, calmly, then waits — clearly wanting this fixed.", "Asks directly why it happened, not to win, but because they want to trust again."],
    press: ["Acts normal, but the usual small affections are missing — no teasing, no extra words.", "Replies on time and politely, a notch cooler than their usual self.", "Smiles a little too briefly, and lets silences sit where they used to fill them."],
    joke: ["Makes a light comment about 'not counting on them anyway', watching for a reaction.", "Turns the disappointment into a running gag that isn't quite funny.", "Teases about the broken promise, but the joke circles back to it twice."],
    flip: ["Says it's totally fine and they didn't expect anything — a little too quickly.", "Acts extra cheerful and busy, avoiding the one topic they're both thinking about.", "Claims they've already forgotten it, yet steers the talk back toward it within a few lines."],
    dodge: ["Pulls back into errands and small talk whenever things get personal.", "Leaves early with a vague excuse when the subject drifts toward it.", "Keeps the conversation strictly practical, refusing any opening to talk about feelings."],
  },
  "own-face": {
    plain: ["Openly stays close and makes it clear, even in front of others, who they're with.", "Says straight out that they don't like the other paying attention elsewhere.", "Claims a spot beside them without apology, ignoring the looks."],
    press: ["Keeps a composed face in public, but their eyes follow the other around the room.", "Speaks casually, yet steps in a little whenever someone else gets close.", "Stays dignified in company, but their replies to the other turn noticeably clipped."],
    joke: ["Jokes about 'keeping an eye on them' in front of everyone — only half joking.", "Teases others away from them with a light remark that has a clear message.", "Plays it off with humor, but the jokes keep steering back to who the other is with."],
    flip: ["Acts aloof in front of everyone, but quietly closes the distance and keeps a hand near them.", "Pointedly ignores them in front of others while tracking every move.", "Says 'do whatever you want' with a shrug, while their jaw stays tight and they don't look away."],
    dodge: ["Excuses themselves from the group rather than show how much it bothers them.", "Goes quiet and pretends to be absorbed in something when others crowd in.", "Waves it off — 'it's nothing' — and changes topic when anyone notices their mood."],
  },
  "lean-doubt": {
    plain: ["Admits they need them, then asks outright whether they can really rely on it.", "Leans on them for help while openly double-checking what they say.", "Says 'I need you, but I'm scared you'll let me down' in plain words."],
    press: ["Keeps coming to them for help, but quietly verifies things behind their back.", "Accepts support with a thank-you, then hesitates before sharing the important part.", "Stays close and dependent while holding back one key piece of information."],
    joke: ["Jokes 'you'd better not ditch me this time', clearly testing them.", "Laughs off their own reliance with self-mocking comments that reveal real worry.", "Teases them about past slip-ups whenever they offer help."],
    flip: ["Insists they can manage alone, yet keeps glancing at them for reassurance while saying it.", "Pushes help away with a cool remark, yet can't stop checking where they are.", "Acts self-sufficient and unimpressed, but panics a little when they're out of reach."],
    dodge: ["Avoids any talk of trust, steering instead to practical arrangements.", "Gets vague and noncommittal when asked what they actually want from them.", "Deflects questions about their reliance and keeps things surface-level."],
  },
  misread: {
    plain: ["Responds to what they believe the other feels, saying it outright even if it's wrong.", "Asks a direct question based on their own mistaken idea of what the other thinks.", "Acts confidently on their reading of the other's intentions, without checking it."],
    press: ["Quietly adjusts their behavior to a feeling they assume the other has.", "Reads hidden meaning into a neutral comment and turns guarded without explaining.", "Keeps polite distance, convinced the other wants it, though no one said so."],
    joke: ["Makes a joke built on their wrong assumption, waiting to see if it lands.", "Teases about what they think the other secretly feels, half hoping to be wrong.", "Plays along with an imagined subtext, covering the uncertainty with humor."],
    flip: ["Acts as if they don't care about the other's supposed feelings, while clearly reacting to them.", "Pretends not to notice something they're sure about — and gets it wrong.", "Behaves the opposite of what they think the other expects, just to avoid being read."],
    dodge: ["Avoids the one topic that could clear up the misunderstanding.", "Cuts off the conversation before the other can correct their assumption.", "Changes the subject whenever the other gets close to explaining themselves."],
  },
});
