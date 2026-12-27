import test from 'node:test';
import assert from 'node:assert/strict';
import { ChannelType } from 'discord.js';
import { voiceReport, formatVoiceReport } from '../src/community.js';

test('raportul identifică tipul canalului și păstrează ID-ul', () => {
  const report = voiceReport([
    { id: '1', name: 'lounge', type: ChannelType.GuildVoice, parentId: 'p' },
    { id: '2', name: 'cinema-etc', type: ChannelType.GuildText }
  ]);
  assert.equal(report.find(x => x.name === 'lounge').status, 'valid');
  assert.equal(report.find(x => x.name === 'lounge').channels[0].parentId, 'p');
  assert.equal(report.find(x => x.name === 'cinema-etc').status, 'alt-tip');
  assert.equal(report.find(x => x.name === 'AFK').status, 'absent');
  assert.match(formatVoiceReport(report), /Există cu alt tip/);
});
