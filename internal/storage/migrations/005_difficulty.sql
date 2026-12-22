-- Practice's difficulty is a choice of its own, over any kind of round: a
-- round keeps the one it was typed at, and whether its mistake limit ended it.
ALTER TABLE rounds ADD COLUMN difficulty TEXT NOT NULL DEFAULT '';
ALTER TABLE rounds ADD COLUMN struck BOOLEAN NOT NULL DEFAULT FALSE;
