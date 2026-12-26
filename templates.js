// Every template supplies editable example inputs to the same builder.
const Templates = (() => {
  const bank=[];
  function template(name, category, icon, color, description, task, fields) {
    bank.push({name,category,icon,color,description,fields:{...Engine.defaults(),task,...fields}});
  }
  template('Explain a concept','Learning','book','purple','Make a topic easy to understand.',
    'Explain how machine learning works.',{
      role:'Computer science tutor',audience:'Beginners',type:'Explain',format:'Study notes',
      context:'I am studying computer science and have never trained a model.',
      constraints:'Include three real-world examples and a short summary. Avoid formulas.',length:'Detailed'
    });
  template('Write code','Coding','code','blue','Build and test a program.',
    'Write a Java program to check whether a number is prime.',{
      type:'Write code',role:'Software developer',audience:'Students',format:'Code & notes',
      context:'I know basic Java loops and conditionals.',constraints:'Read a single integer. Test 1, 2, 15 and 17. Explain the time complexity.'
    });
  template('Draft an email','Writing','mail','orange','Find the right words and tone.',
    'Write an email asking my project guide for feedback on my mini project.',{
      type:'Write an email',role:'Editor',tone:'Professional',audience:'Professionals',format:'Email',
      context:'My first working version of AI Prompt Assistant is ready for review.',
      constraints:'Ask for a 15-minute meeting this week. Use placeholders for names.',length:'Under 100 words'
    });
  template('Summarize text','Productivity','file','green','Extract the most important details.',
    'Summarize the passage below for a quick revision before class.',{
      type:'Summarize',role:'Editor',audience:'College students',format:'Bullet points',
      context:'In a computer network, a router forwards packets between networks. A switch connects devices within a local network. A home networking device often combines both functions.',
      constraints:'Use exactly two points and retain the difference between a router and a switch.'
    });
  template('Exam answer','Learning','cap','blue','Organize a 10-mark answer.',
    'Explain the four necessary conditions for a deadlock in an operating system.',{
      type:'Explain',role:'Computer science tutor',audience:'College students',format:'Study notes',
      context:'I am preparing a 10-mark B.Tech exam answer.',constraints:'Include a definition, the four conditions, a small resource allocation example and a conclusion.'
    });
  template('Compare topics','Learning','compare','teal','Study two options side by side.',
    'Compare TCP and UDP for a computer networks exam.',{
      type:'Compare',role:'Computer science tutor',audience:'College students',format:'Table',
      constraints:'Use six rows, including reliability, connection setup and use cases.'
    });
  template('Debug a program','Coding','bug','red','Find and fix a small mistake.',
    'Debug this Python function. It should return the mean of all the numbers.',{
      type:'Debug',role:'Software developer',audience:'Beginners',format:'Code & notes',
      context:'def mean(numbers):\n    return sum(numbers) / (len(numbers) - 1)\n\nmean([2, 4])  # expected 3, observed 6',
      constraints:'Show a minimal fix and define the behavior for an empty list.'
    });
  template('Practice quiz','Learning','checklist','green','Create questions and an answer key.',
    'Create five multiple-choice questions about SQL joins.',{
      type:'Quiz',role:'Teacher',audience:'Beginners',context:'I have covered INNER JOIN and LEFT JOIN.',
      constraints:'Use four options per question. Include one question about unmatched rows.'
    });
  template('Project ideas','Coding','bulb','orange','Explore ideas for a student project.',
    'Suggest five mini project ideas for a community service project.',{
      type:'Brainstorm',role:'Software developer',audience:'College students',format:'Numbered list',
      context:'We have two weeks and a team of three. We know HTML, CSS and JavaScript.',
      constraints:'Use free resources and describe a useful demo for each idea.'
    });
  template('Study plan','Productivity','calendar','purple','Set a realistic learning schedule.',
    'Create a seven-day plan to learn arrays and strings in Java.',{
      type:'Plan',role:'Computer science tutor',audience:'Beginners',format:'Table',
      context:'I know the basics of Java and can study for 90 minutes a day.',
      constraints:'Include a practice task, a time estimate, a checkpoint and one revision day.'
    });
  template('Resume bullet points','Writing','briefcase','teal','Describe your work with evidence.',
    'Write three concise resume bullets for my mini project.',{
      type:'General',role:'Career coach',audience:'Professionals',tone:'Professional',format:'Bullet points',
      context:'I built a prompt engineering tool with template selection, local history and a response review checklist.',
      constraints:'Start each bullet with an action verb. Use only the facts provided. Do not invent metrics.'
    });
  template('Presentation outline','Writing','screen','blue','Plan a short project presentation.',
    'Outline a five-slide presentation on responsible use of AI in college.',{
      type:'General',role:'Technical writer',audience:'Students',tone:'Friendly',format:'Numbered list',
      context:'I have five minutes to speak to a class of first-year engineering students.',
      constraints:'Give each slide a title, one key point and one visual suggestion. Include a privacy example.'
    });
  const sampleA='Machine learning is a type of AI that uses data to make predictions. An example is a spam filter.';
  const sampleB='Machine learning is a branch of AI in which a computer learns patterns from examples and applies them to new data.\n\nHow it works\nA spam filter studies emails already labeled “spam” or “not spam.” It learns which patterns often go with spam. We test it on messages it has never seen before to check how well it works.\n\nThree real-world examples\n1. Email filters flag likely spam.\n2. Streaming apps suggest movies based on viewing patterns.\n3. Voice assistants recognize spoken words from patterns in audio.\n\nSummary\nA model learns from examples to make predictions. Its predictions can be wrong, especially when new data differs from its training examples.';
  return {bank, sampleA, sampleB};
})();
if(typeof module!=='undefined') module.exports=Templates;
