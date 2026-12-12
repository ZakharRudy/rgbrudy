const fs = require("node:fs");
exports.load = (file) => {
  try {
    const data = JSON.parse(fs.readFileSync(file, "utf8"));
    return data?.version === 1 ? data : null;
  } catch {
    return null;
  }
};
exports.save = (file, data) => {
  fs.writeFileSync(file + ".tmp", JSON.stringify(data));
  fs.renameSync(file + ".tmp", file);
};
