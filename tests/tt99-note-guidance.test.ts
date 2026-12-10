import assert from 'node:assert/strict';
import test from 'node:test';
import { noteDefinitions } from '../src/tt99-notes.ts';
import { noteGuidance } from '../src/tt99-note-guidance.ts';
import { noteBlankCount, noteOutline, noteOutlineHeadings, noteTextReady } from '../src/tt99-note-outline.ts';

test('each B09 heading has an instruction and evidence source in the correct regime', () => {
  for (const regime of ['TT99', 'TT133'] as const) {
    for (const note of noteDefinitions({regime})) {
      const guide = noteGuidance(note.id, {regime});
      assert.ok(guide, `${regime} ${note.id}: missing guide`);
      assert.deepEqual(guide.items.map(entry => entry.label), noteOutlineHeadings(note.id, {regime}), `${regime} ${note.id}: guide and outline drifted`);
      for (const entry of guide.items) {
        assert.ok(entry.instruction.trim(), `${regime} ${note.id}: missing instruction`);
        assert.ok(entry.source.trim(), `${regime} ${note.id}: missing evidence source`);
      }
      for (const key of ['placeholder','source','example','notApplicable'] as const) assert.ok(guide[key].trim());
    }
  }
  assert.equal(noteGuidance('I', {regime:'TT58'}), undefined);
  assert.equal(noteGuidance('VI', {regime:'TT99'}), undefined);
  assert.equal(noteGuidance('IX', {regime:'TT133'}), undefined);
});

test('TT133 help covers all receivables/payables and provision; VII is restricted cash', () => {
  const tt133 = {regime:'TT133' as const};
  const headings = noteOutlineHeadings('V', tt133);
  assert.equal(headings[2], 'Các khoản phải thu');
  assert.equal(headings[8], 'Các khoản phải trả');
  assert.equal(headings[11], 'Dự phòng phải trả');
  assert.match(noteGuidance('V', tt133)!.items[2].instruction, /trả trước người bán/);
  assert.match(noteGuidance('V', tt133)!.items[8].instruction, /người mua trả trước/);
  assert.match(noteGuidance('V', tt133)!.items[11].instruction, /bảo hành/);
  assert.equal(noteGuidance('I', tt133)!.items.length, 6);
  assert.equal(noteGuidance('VII', tt133)!.items.length, 2);
  assert.match(noteGuidance('VII', tt133)!.placeholder, /không chọn lập B03-DNN/);
  assert.match(noteGuidance('III', tt133)!.example, /133\/2016/);
  assert.doesNotMatch(noteGuidance('III', tt133)!.example, /99\/2025/);
  assert.match(noteGuidance('VII')!.placeholder, /doanh thu/);
  assert.match(noteGuidance('VIII')!.placeholder, /vay\/trả gốc/);
});

test('blank progress keeps unedited outlines pending and recognizes completed or legacy narratives', () => {
  const outline = noteOutline('I');
  assert.equal(noteBlankCount(outline), 9);
  assert.equal(noteTextReady(outline), false);
  const partiallyFilled = outline.replace('⟦…⟧', 'Công ty TNHH');
  assert.equal(noteBlankCount(partiallyFilled), 8);
  assert.equal(noteTextReady(partiallyFilled), false);
  const filled = outline.replaceAll('⟦…⟧', 'Nội dung đã đối chiếu hồ sơ');
  assert.equal(noteBlankCount(filled), 0);
  assert.equal(noteTextReady(filled), true);
  assert.equal(noteBlankCount(''), 0);
  assert.equal(noteTextReady(' \n '), false);
  assert.equal(noteTextReady('Nội dung hồ sơ đã lưu từ phiên bản trước.'), true);
});
