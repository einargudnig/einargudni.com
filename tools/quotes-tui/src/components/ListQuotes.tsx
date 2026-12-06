import React, { useState, useEffect } from "react";
import { Box, Text, useInput } from "ink";
import { listQuotes, type Quote } from "../utils/efni.js";

interface ListQuotesProps {
  onBack: () => void;
}

export function ListQuotes({ onBack }: ListQuotesProps) {
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    listQuotes().then(setQuotes, (error: unknown) =>
      setFailure(error instanceof Error ? error.message : String(error)),
    );
  }, []);

  useInput((input, key) => {
    if (key.escape) {
      onBack();
    }
    if (key.upArrow && selectedIndex > 0) {
      setSelectedIndex(selectedIndex - 1);
    }
    if (key.downArrow && selectedIndex < quotes.length - 1) {
      setSelectedIndex(selectedIndex + 1);
    }
  });

  if (quotes.length === 0) {
    return (
      <Box flexDirection="column" padding={1}>
        <Text color={failure ? "red" : "yellow"}>{failure ?? "No quotes found."}</Text>
        <Text color="gray" dimColor>
          Press Escape to go back
        </Text>
      </Box>
    );
  }

  return (
    <Box flexDirection="column" padding={1}>
      <Text bold>Your Quotes ({quotes.length})</Text>
      <Text color="gray" dimColor>
        Use arrow keys to navigate, Escape to go back
      </Text>

      <Box marginTop={1} flexDirection="column">
        {quotes.map((quote, index) => (
          <Box
            key={quote.id}
            marginY={1}
            flexDirection="column"
            borderStyle={index === selectedIndex ? "round" : undefined}
            borderColor={index === selectedIndex ? "cyan" : undefined}
            paddingX={index === selectedIndex ? 1 : 0}
          >
            <Text color={index === selectedIndex ? "cyan" : "white"}>"{quote.text}"</Text>
            <Text color="gray">
              — {quote.author}
              {quote.source ? `, ${quote.source}` : ""} ({quote.date})
            </Text>
          </Box>
        ))}
      </Box>
    </Box>
  );
}
