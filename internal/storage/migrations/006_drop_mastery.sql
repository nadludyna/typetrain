-- No typist picks the accuracy of a mastered letter: it is the same for
-- everyone (AccMaster in internal/config).
ALTER TABLE progress DROP COLUMN mastery;
