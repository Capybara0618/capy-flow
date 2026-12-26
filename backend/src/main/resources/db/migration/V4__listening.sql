-- Only bundled original recordings may be served by the site. Other works link out.
CREATE TABLE listening_tracks (
  id varchar(64) PRIMARY KEY,
  title varchar(90) NOT NULL,
  artist varchar(90) NOT NULL,
  album varchar(90) NOT NULL,
  note varchar(320) NOT NULL,
  url text NOT NULL,
  local_audio boolean NOT NULL DEFAULT false,
  removed boolean NOT NULL DEFAULT false,
  edited_at timestamptz NOT NULL DEFAULT now(),
  CHECK (NOT local_audio OR (id IN ('sun','rain') AND url = '/audio/' || id || '.mp3' AND NOT removed))
);
INSERT INTO listening_tracks(id, title, artist, album, note, url, local_audio) VALUES
('sun', '午后的橘子汽水', 'Capy Flow', '楼道里的风', '推开窗，给手里的汽水加两块冰。', '/audio/sun.mp3', true),
('rain', '雨落在窗台', 'Capy Flow', '潮水来信', '把台灯调暗一点，听窗外的雨。', '/audio/rain.mp3', true);

CREATE TABLE listening_tapes (
  id varchar(64) PRIMARY KEY,
  title varchar(60) NOT NULL,
  sky text NOT NULL CHECK (sky IN ('room','dusk','rain','sun')),
  light boolean NOT NULL,
  edited_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE listening_items (
  tape varchar(64) REFERENCES listening_tapes ON DELETE CASCADE,
  track varchar(64) REFERENCES listening_tracks NOT NULL,
  position int NOT NULL CHECK (position >= 0),
  PRIMARY KEY(tape, track),
  UNIQUE(tape, position)
);
INSERT INTO listening_tapes(id,title,sky,light) VALUES
('a', '下班路上','dusk',true), ('b','写代码','rain',true), ('c','深夜','room',false), ('d','周末','sun',false);
INSERT INTO listening_items(tape,track,position) VALUES
('a','sun',0), ('a','rain',1), ('b','rain',0), ('b','sun',1), ('c','rain',0), ('d','sun',0);
