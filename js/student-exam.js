// Use the published student response link. Keep questions and answer keys in the exam platform.
const studentExam = {
  title: '',
  schedule: '',
  responderUrl: '',
};

if (studentExam.responderUrl) {
  const examUrl = URL.canParse(studentExam.responderUrl) && new URL(studentExam.responderUrl);
  if (examUrl && examUrl.protocol === 'https:' && !examUrl.username && !examUrl.password) {
    document.getElementById('exam-title').textContent = studentExam.title || 'Online exam';
    document.getElementById('exam-schedule').textContent = studentExam.schedule;
    document.getElementById('start-exam').href = examUrl.href;
    document.getElementById('exam-entry').hidden = false;
    document.getElementById('exam-status').hidden = true;
  }
}
