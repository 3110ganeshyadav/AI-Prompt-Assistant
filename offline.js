/* A transparent fallback for classroom demonstrations. The examples are shown
   only for exact matches. An edited prompt never silently receives a canned answer. */
const Offline = (() => {
  'use strict';
  const cases = {
    'Explain a concept': Templates.sampleB,
    'Write code': `import java.util.Scanner;

public class Main {
    static boolean isPrime(int n) {
        if (n < 2) return false;
        for (int d = 2; d <= n / d; d++) {
            if (n % d == 0) return false;
        }
        return true;
    }

    public static void main(String[] args) {
        Scanner input = new Scanner(System.in);
        int n = input.nextInt();
        System.out.println(isPrime(n) ? "Prime" : "Not prime");
    }
}

Why it works
Every composite number has at least one factor no greater than its square root. The condition d <= n / d tests that bound without multiplying two large integers.

Try these inputs
1 → Not prime
2 → Prime
15 → Not prime
17 → Prime

Worst-case time is O(√n). Extra space is O(1).`,
    'Draft an email': `Subject: Feedback on my AI Prompt Assistant mini project

Dear [Guide’s Name],

The first working version of my AI Prompt Assistant is ready. Could we meet for 15 minutes this week so I can show you how it builds prompts and collects feedback on responses?

I’d appreciate your suggestions on making the tool easier for students to use. Please let me know a convenient time.

Thank you,
[Your Name]`,
    'Exam answer': `Deadlock in an operating system

A deadlock occurs when a group of processes cannot proceed because each one is waiting for a resource held by another process in the group.

Four necessary conditions

1. Mutual exclusion. A resource can be used by only one process at a time.
2. Hold and wait. A process holds one resource while waiting for another.
3. No preemption. A resource cannot be taken away forcibly. The holder releases it voluntarily.
4. Circular wait. Each process in a cycle waits for a resource held by the next one.

Example

P1 holds the printer and requests the scanner. P2 holds the scanner and requests the printer. Neither can finish, so neither releases its resource.

Prevention

Require both processes to acquire the printer before the scanner. This consistent order prevents circular wait.

Conclusion

Preventing any one of the four necessary conditions prevents this kind of deadlock.`,
    'Compare topics': `Feature | TCP | UDP
Connection | Establishes a connection | Sends individual datagrams
Delivery | Detects loss and retransmits | No built-in retransmission
Ordering | Delivers bytes in order | Datagrams may arrive out of order
Data unit | Continuous byte stream | Separate messages
Flow control | Built in | No built-in flow control
Example use | SSH file transfer | A typical DNS query

TCP helps when a complete ordered stream matters. UDP lets applications manage timing and loss themselves.`,
    'Debug a program': `The sum must be divided by the count of values. Subtracting one gives the wrong divisor and fails on a one-element list.

def mean(numbers):
    if not numbers:
        raise ValueError("Mean requires at least one number")
    return sum(numbers) / len(numbers)

assert mean([2, 4]) == 3
assert mean([5]) == 5

An empty list raises ValueError because its arithmetic mean is undefined.`,
    'Practice quiz': `1. Which join returns only matched rows?
A. LEFT JOIN   B. INNER JOIN   C. FULL JOIN   D. CROSS JOIN

2. Which join keeps every row from the left table?
A. LEFT JOIN   B. INNER JOIN   C. RIGHT JOIN   D. CROSS JOIN

3. What appears in the right-hand columns of an unmatched LEFT JOIN row?
A. Zero   B. Empty text   C. NULL   D. The previous value

4. One customer matches three orders. How many rows does an INNER JOIN on that customer ID return for this customer?
A. One   B. Two   C. Zero   D. Three

5. After a LEFT JOIN, which condition finds rows without a matching order if order_id is a non-null primary key?
A. order_id = 0   B. order_id IS NULL   C. order_id = NULL   D. order_id > 0

Answer key
1. B. An INNER JOIN keeps matching pairs.
2. A. LEFT JOIN preserves unmatched left rows too.
3. C. Missing right-hand values are filled with NULL.
4. D. Each matching pair produces a row.
5. B. IS NULL tests for missing right-hand values.`,
    'Project ideas': `1. Village notice board
Build a searchable page for public announcements. Demo a date filter that hides expired notices.

2. Water usage diary
Use local browser storage to track estimated daily usage. Show a weekly total from fictional entries.

3. Waste sorting quiz
Display common waste items and let people pick a category. Use locally verified disposal guidance to explain each answer.

4. Library availability tracker
Track books available in a community reading room. Demo borrowing and returning a sample book.

5. Spoken English practice cards
Build a collection of everyday conversations. Show a random scenario and reveal a sample reply.

Each idea can use HTML, CSS and JavaScript. A three-person team can split content, interface and testing across two weeks.`,
    'Study plan': `Day | Learning | Practice | Checkpoint
1 | Array basics, 30 min | Traverse and sum, 45 min | Test an empty array, 15 min
2 | Searching, 25 min | Find min and max, 50 min | Test negative values, 15 min
3 | Two pointers, 25 min | Reverse an array, 50 min | Test odd lengths, 15 min
4 | Strings, 30 min | Count vowels, 45 min | Test mixed case, 15 min
5 | Character counts, 25 min | Check anagrams, 50 min | Explain the time cost, 15 min
6 | Problem selection, 10 min | Solve two mixed tasks, 65 min | Record mistakes, 15 min
7 | Revision, 30 min | Redo two problems, 45 min | Explain both solutions, 15 min`,
    'Resume bullet points': `• Built a prompt engineering tool that helps users start from reusable templates.
• Implemented local history so users can reopen earlier prompts.
• Added a response review checklist for assessing generated answers.`,
    'Presentation outline': `1. What can AI help us do?
Key point — AI can suggest explanations and practice problems.
Visual — A student question next to a sample answer.

2. Protect personal details
Key point — Remove names, roll numbers and contact information before sharing a document.
Visual — A mock form with identifying fields covered.

3. Check the answer
Key point — Compare important claims with a textbook or another reliable reference.
Visual — An answer with one claim highlighted for checking.

4. Respect academic rules
Key point — Follow the instructor’s guidance and acknowledge allowed assistance.
Visual — A small assignment checklist.

5. Explain it yourself
Key point — Try solving a similar question without assistance.
Visual — A worked example alongside a new practice task.`
  };
const index = new Map(Templates.bank.map(t=>[Engine.compose(t.fields).text,cases[t.name]]));
  const pointWords=['zero','one','two','three','four','five','six','seven','eight','nine','ten'];
  const terms = line=>(line.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}]+/gu)||[])
    .filter(term=>term.length>2&&!/^(the|and|for|but|has|had|was|are|with|this|that|from|its|they|you|have|will|their|into|when|each|then|than|not|can|our)$/.test(term));
  function extract(source,instructions,format){
    const sentences=Array.from(new Set(source.trim().split(/(?<=[.!?।])\s+|\n+/u).map(s=>s.trim()).filter(Boolean)));
    if(sentences.length<2)return '';
    const requested=instructions.match(/\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:short\s+|key\s+)?(?:sentences?|points?|bullets?|lines?)/i);
    const number=requested?(Number(requested[1])||pointWords.indexOf(requested[1].toLowerCase())):Math.min(4,Math.ceil(sentences.length/2));
    if(number<1||number>10||number>sentences.length)return '';
    const counts=new Map();
    const scored=sentences.map((s,i)=>({s,i,tokens:[...new Set(terms(s))]}));
    for(const {tokens} of scored) for(const term of tokens)counts.set(term,(counts.get(term)||0)+1);
    for(const entry of scored){
      const words=entry.tokens;
      entry.score=words.reduce((sum,word)=>sum+Math.log(1+counts.get(word)),0)/Math.sqrt(1+words.length)+(entry.i===0?1:0);
    }
    const selected=scored.sort((a,b)=>b.score-a.score).slice(0,number).sort((a,b)=>a.i-b.i);
    const paragraph=format==='Paragraphs'||/\bparagraph\b/i.test(instructions);
    const numbered=format==='Numbered list'||/\bnumbered\b/i.test(instructions);
    return selected.map(({s},i)=>(paragraph?'':numbered?(i+1)+'. ':'• ')+s).join(paragraph?' ':'\n');
  }
  function answer(prompt,record){
    const original=record.form.task===prompt;
    if(!original && prompt!==record.text)return null;
    if(index.get(prompt))return {kind:'example',source:'Offline example',text:index.get(prompt),prompt};
    if(original&&prompt===Templates.bank[0].fields.task)return {kind:'example',source:'Offline example',text:Templates.sampleA,prompt};
    const f=record.form;
    if(!original&&record.intent==='Summarize'&&f.context?.trim()&&prompt.includes(f.context.trim())&&
       ['Auto','Bullet points','Paragraphs','Numbered list'].includes(f.format)&&f.language==='Auto'){
      const text=extract(f.context,f.task+' '+f.constraints,f.format);
      if(text)return {kind:'extract',source:'Extractive summary',text,prompt};
    }
    return null;
  }
  return {answer,extract};
})();
if(typeof module!=='undefined')module.exports=Offline;
