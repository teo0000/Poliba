# Poliba
Project, for teacher Mongiello of the software partner architeture


Proposal 4 – Pattern Arena: Real-Time Multiplayer Serious Game
Objective: Let teams of students compete in real time on recognising and applying design patterns, 
with fair and replayable matches. Each round presents a design problem or a code fragment, and at the 
end of the match every move can be reviewed step by step for debriefing in class.
Architecture:
• CQRS and Event Sourcing: every player action is stored as an event, so the match state can be 
rebuilt, audited and replayed.
• Real-Time Communication: live scoreboards and game state pushed to clients via WebSocket.
