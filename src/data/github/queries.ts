export const UserContributions = /* GraphQL */ `
  query UserContributions($login: String!, $from: DateTime!, $to: DateTime!) {
    user(login: $login) {
      contributionsCollection(from: $from, to: $to) {
        contributionCalendar {
          weeks {
            contributionDays {
              date
              contributionCount
            }
          }
        }
      }
    }
  }
`;

// What a project page shows about its repository. Asked for on its own, so a
// failure here leaves the pinboard and the feed alone.
export const UserRepositories = /* GraphQL */ `
  query UserRepositories($login: String!) {
    user(login: $login) {
      repositories(
        first: 100
        ownerAffiliations: OWNER
        privacy: PUBLIC
        orderBy: { field: PUSHED_AT, direction: DESC }
      ) {
        nodes {
          nameWithOwner
          stargazerCount
          pushedAt
          defaultBranchRef {
            target {
              ... on Commit {
                committedDate
              }
            }
          }
          languages(first: 5, orderBy: { field: SIZE, direction: DESC }) {
            totalSize
            edges {
              size
              node {
                name
              }
            }
          }
        }
      }
    }
  }
`;

export const UserActivity = /* GraphQL */ `
  query UserActivity($login: String!) {
    user(login: $login) {
      pullRequests(
        first: 20
        orderBy: { field: CREATED_AT, direction: DESC }
      ) {
        nodes {
          id
          title
          url
          state
          createdAt
          mergedAt
          repository {
            nameWithOwner
          }
        }
      }
      issues(
        first: 10
        orderBy: { field: CREATED_AT, direction: DESC }
      ) {
        nodes {
          id
          title
          url
          createdAt
          repository {
            nameWithOwner
          }
        }
      }
      repositories(
        first: 10
        ownerAffiliations: OWNER
        privacy: PUBLIC
        orderBy: { field: STARGAZERS, direction: DESC }
      ) {
        totalCount
        nodes {
          nameWithOwner
          stargazerCount
          releases(first: 3, orderBy: { field: CREATED_AT, direction: DESC }) {
            nodes {
              id
              name
              tagName
              url
              publishedAt
              createdAt
            }
          }
        }
      }
    }
  }
`;
